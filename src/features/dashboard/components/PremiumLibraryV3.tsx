import React, { useState, useEffect, useMemo } from 'react';
import { useNavigation } from '../../../navigation/navigation';
import { HYBRID_TITLE, HYBRID_DESCRIPTION, HYBRID_EQUIPMENT } from '../../../domain/workout/hybrid15';
import { HIIT_TITLE, HIIT_DESCRIPTION } from '../../../domain/workout/hiit15';
import { FUNCIONAL_TITLE, FUNCIONAL_DESCRIPTION } from '../../../domain/workout/funcional15';
import { GYMPLAN_TITLE, GYMPLAN_DESCRIPTION } from '../../../domain/workout/gymplan15';
import { Dumbbell, ChevronRight, ChevronDown } from 'lucide-react';
import './protocolCatalog.css';
import { motion } from 'motion/react';
import { premiumProtocolsApi, PremiumProtocol, getProtocolAccessType } from '../../../lib/api/premiumProtocolsApi';
import { premiumProtocolRealtimeService } from '../../../lib/api/PremiumProtocolRealtimeService';
import { authApi } from '../../../lib/api/authApi';
import { UserProfile } from '../../../types';
import { isAdmin } from '../../../lib/utils/auth';

interface PremiumLibraryV3Props {
  profile: UserProfile | null;
  onRefreshDashboard: () => void;
  onTabChange: (tab: 'protocols' | 'evolution' | 'premium') => void;
  history?: any[];
}

type CardProps = {key?:React.Key; title:string; subtitle?:string; duration?:string; objective?:string; image?:string; tags:string[]; description?:string; equipment?:string; label:string; onOpen:()=>void};
export function EditorialProtocolCard({title, subtitle, duration, objective, image, tags, description, equipment, label, onOpen}:CardProps) {
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[image]);
 return <article className="protocol-editorial-card">
  <div className="protocol-editorial-hero">
   {image&&!failed?<img alt="" src={image} loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<Dumbbell className="protocol-hero-placeholder" aria-hidden="true" size={60}/>}
   <div className="protocol-editorial-shade"/>
   {duration&&<span className="protocol-editorial-time">{duration}</span>}
   <div className="protocol-editorial-title"><h3>{title}</h3>{subtitle&&<p>{subtitle}</p>}</div>
  </div>
  <div className="protocol-editorial-body">
   {objective&&<p className="protocol-editorial-objective">{objective}</p>}
   <p className="protocol-editorial-tags">{tags.filter(Boolean).slice(0,2).join(' · ')}</p>
   <div className="protocol-editorial-actions">
   <details className="protocol-editorial-details"><summary>Detalhes <ChevronDown size={16} aria-hidden="true"/></summary>
    <div className="protocol-editorial-expanded">{description&&<p>{description}</p>}{tags.length>0&&<p>{tags.join(' · ')}</p>}{equipment&&<p>{equipment}</p>}</div>
   </details>
   <button type="button" className="protocol-editorial-cta" onClick={onOpen}>{label}<ChevronRight size={17} aria-hidden="true"/></button>
   </div>
  </div>
 </article>
}
function GuidedCatalogCards(){
 const {navigate}=useNavigation();
 const entries=[
 {route:'hybrid15' as const,title:HYBRID_TITLE,objective:'Força e condicionamento',duration:'15 min',image:'/hybrid15-media/flexao-inclinada-pexels-v1-poster.webp',tags:['Iniciante','sem impacto','3x/semana','calistenia','HIIT'],description:HYBRID_DESCRIPTION,equipment:HYBRID_EQUIPMENT},
 {route:'hiit15' as const,title:HIIT_TITLE,objective:'Cardio de corpo inteiro',duration:'15 min',image:'/hiit15-real/standing-climber-v5.webp',tags:['3 intensidades','Ficha editável','Peso corporal'],description:HIIT_DESCRIPTION},
 {route:'funcional15' as const,title:FUNCIONAL_TITLE,objective:'Funcional cronometrado',duration:'25 min total',image:'/funcional15-media/hip-hinge.webp',tags:['3 intensidades','Ficha editável','Peso corporal','15 min de circuito'],description:FUNCIONAL_DESCRIPTION},
 {route:'gymplan15' as const,title:GYMPLAN_TITLE,objective:'Força cronometrada · GymPlan',duration:'15 min total',image:'/gymplan15-media/dumbbell-goblet-squat.webp',tags:['3 intensidades','Ficha editável','Halteres leves','Vídeos GymPlan CC0'],description:GYMPLAN_DESCRIPTION},
 {route:'garmin15' as const,title:'Garmin',objective:'2 voltas · 7 exercícios',duration:'15 min',image:'/garmin15-media/bodyweight-squat-flow-v1.webp',tags:[],description:'2 voltas · 7 exercícios · 15 min'}
 ];
 return <>{entries.map(({route,title,...entry})=>{const [heading,...rest]=title.split(' — ');return <EditorialProtocolCard key={route} title={heading} subtitle={rest.join(' — ')} {...entry} label="Ver programa" onOpen={()=>navigate(route)}/>})}</>;
}
export const PremiumLibraryV3: React.FC<PremiumLibraryV3Props> = ({ profile, onRefreshDashboard, onTabChange }) => {
  const [protocols, setProtocols] = useState<PremiumProtocol[]>([]);
  const [activeTab, setActiveTab] = useState<'public' | 'premium'>('public');
  const [selectedProtocol, setSelectedProtocol] = useState<PremiumProtocol | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    loadData();

    const unsubscribe = premiumProtocolRealtimeService.subscribe((payload) => {
      console.log('[PremiumLibraryV3] Real-time protocol update received, re-fetching...', payload);
      loadData();
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const loadData = async () => {
    const list = await premiumProtocolsApi.getProtocols();
    const filteredList = list.filter(p => {
      // Keep only active protocols
      if (p.is_active === false) return false;
      
      // Allow published and potentially missing status, but NOT archived or draft
      const status = p.status || 'published';
      return status !== 'archived' && status !== 'draft';
    });
    setProtocols(filteredList);
  };

  const filteredProtocols = useMemo(() => {
    return protocols.filter(p => {
      const accessType = getProtocolAccessType(p);
      console.log('[LIBRARY_PROTOCOL]', {
        id: p.id,
        name: p.name,
        accessType,
        category: p.category,
        premium: p.premium,
        is_premium: p.is_premium,
        status: p.status,
        is_active: p.is_active,
        is_deleted: p.is_deleted
      });
      return activeTab === accessType;
    });
  }, [protocols, activeTab]);

  const handleOpenProtocolDetail = async (p: PremiumProtocol) => {
    setLoadingDetail(true);
    setDetailError(null);
    setSelectedProtocol(p);
    
    try {
      console.log('[PROTOCOL_DETAIL_LOAD] Starting load for:', p.id);
      
      const fullProtocol = await premiumProtocolsApi.getProtocolById(p.id);
      
      if (!fullProtocol) {
        setDetailError('Protocolo não encontrado.');
        console.log('[PROTOCOL_DETAIL_LOAD] Protocol not found:', p.id);
        setLoadingDetail(false);
        return;
      }
      
      setSelectedProtocol(fullProtocol);
      
      console.log('[PROTOCOL_DETAIL_LOAD] Success:', {
        id: fullProtocol.id,
        name: fullProtocol.name,
        daysCount: fullProtocol.workouts?.length || 0,
        hasLegacyWorkouts: !!(p.workouts && p.workouts.length > 0)
      });
    } catch (err) {
      console.error('[PROTOCOL_DETAIL_LOAD] Error loading protocol:', err);
      setDetailError('Não foi possível carregar este protocolo.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleClone = async (p: PremiumProtocol) => {
    try {
        const u = await authApi.getUser();
        if (!u) {
            console.error("User not logged in");
            return;
        }

        await premiumProtocolsApi.cloneToUser(u.id, p.id);
        console.log('Protocol cloned successfully:', p.name);
        setSelectedProtocol(null);
        onRefreshDashboard();
    } catch (e) {
        console.error(e);
    }
  };

  return (
    <div className="protocol-catalog max-w-7xl mx-auto">
      <header className="mb-4">
        <h1 className="protocol-catalog-heading">Protocolos</h1>
        <p className="protocol-catalog-subtitle">Escolha um protocolo e comece hoje.</p>
      </header>

      <div className="protocol-catalog-tabs" aria-label="Tipo de protocolo">
        {(['public','premium'] as const).map(tab=><button key={tab} type="button" aria-pressed={activeTab===tab} onClick={()=>setActiveTab(tab)}>{tab==='premium'?'🏆 Premium':'🌎 Pública'}</button>)}
      </div>
      <div className="protocol-catalog-grid">
        {activeTab==='public'&&<GuidedCatalogCards/>}
        {filteredProtocols.map(p=>{
          const goals:Record<string,string>={hypertrophy:'Hipertrofia',strength:'Força',weight_loss:'Emagrecimento',performance:'Performance',specialization:'Especialização'};
          const difficulties:Record<string,string>={beginner:'Iniciante',intermediate:'Intermediário',advanced:'Avançado'};
          return <EditorialProtocolCard key={p.id} title={p.name} description={p.description} image={p.image_url}
            duration={p.duration_weeks>0?p.duration_weeks+' semanas':undefined}
            objective={goals[p.goal?.toLowerCase()]||p.goal} tags={[difficulties[p.difficulty?.toLowerCase()]||p.difficulty,p.frequency>0?p.frequency+'x/semana':'']}
            label="Ver Protocolo" onOpen={()=>handleOpenProtocolDetail(p)}/>;
        })}
      </div>

      {/* Detail Modal */}
      {selectedProtocol && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-6 rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto pb-24 mt-[17px]"
          >
            <h2 className="text-2xl font-bold">{selectedProtocol.name}</h2>
            <p className="text-slate-600 mt-2">{selectedProtocol.description}</p>
            
            {loadingDetail ? (
              <div className="mt-8 flex flex-col items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-slate-500 text-sm mt-3 font-medium">Carregando detalhes do protocolo...</p>
              </div>
            ) : detailError ? (
              <div className="mt-8 text-center py-8 bg-red-50/50 border border-red-100 rounded-2xl p-4">
                <p className="text-red-600 font-semibold text-sm">{detailError}</p>
              </div>
            ) : !selectedProtocol.workouts || selectedProtocol.workouts.length === 0 ? (
              <div className="mt-8 text-center py-8 bg-slate-50 rounded-2xl p-4 border border-dashed border-slate-200">
                <p className="text-slate-500 text-sm font-medium">Este protocolo ainda não possui treinos cadastrados.</p>
              </div>
            ) : (
              <div className="mt-6 max-h-80 overflow-y-auto pr-2">
                {selectedProtocol.workouts.map(workout => (
                  <div key={workout.id} className="mb-4">
                    <h4 className="font-semibold text-slate-800">{workout.name}</h4>
                    <ul className="text-sm text-slate-600 list-disc ml-4 mt-1">
                      {workout.exercises.map((exercise, idx) => (
                        <li key={idx}>
                          {exercise.exercise_name || 'Exercício'} - {exercise.sets}x{exercise.reps}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex gap-3">
                <button className="flex-1 px-4 py-2 bg-slate-100 rounded-lg" onClick={() => setSelectedProtocol(null)}>Fechar</button>
                <button 
                  disabled={loadingDetail || !!detailError || !selectedProtocol.workouts || selectedProtocol.workouts.length === 0}
                  className="flex-1 px-4 py-2 bg-slate-900 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed" 
                  onClick={() => handleClone(selectedProtocol)}
                >
                  Adicionar ao meu treino
                </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
