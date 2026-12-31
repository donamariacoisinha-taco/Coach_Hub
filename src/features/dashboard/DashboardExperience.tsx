import React from 'react';
import {ChevronRight, Volume2,Dumbbell,Plus,Calendar,FileText,ArrowLeft} from 'lucide-react';
import type {View} from '../../navigation/navigation';
import type {DashboardSection,DashboardStyle} from './dashboardPreferences';
import type {CalendarDay} from './dashboardDayState';
type Navigate=(view:View,params?:any)=>void;
export const GUIDED_PROGRAMS=[
 {route:'hybrid15' as const,name:'Híbrido 15',goal:'Calistenia + HIIT',time:'15 min',detail:'Iniciante · Sem saltos',image:'/hybrid15-media/flexao-inclinada-pexels-v1-poster.webp'},
 {route:'hiit15' as const,name:'HIIT 15',goal:'Cardio intenso',time:'15 min',detail:'3 intensidades',image:'/hiit15-real/burpees-v3.webp'},
 {route:'funcional15' as const,name:'Funcional 15',goal:'Corpo inteiro',time:'25 min total',detail:'15 min de circuito',image:'/funcional15-media/hip-hinge-positions-v2.webp'},
 {route:'gymplan15' as const,name:'GymPlan 15',goal:'Força e mobilidade',time:'15 min',detail:'Halteres leves',image:'/gymplan15-media/dumbbell-goblet-squat.webp'},
 {route:'garmin15' as const,name:'Garmin',goal:'Cardio e corpo inteiro',time:'15 min',detail:'7 exercícios · 2 voltas',image:'/garmin15-media/bodyweight-squat-flow-v1.webp'}
] as const;
type Personal={id:string;name:string;exercises_count?:number|null;is_public_admin?:boolean};
const labels:Record<Exclude<DashboardSection,'home'>,string>={guided:'Treinos guiados por voz',muscle:'Musculação'};
export function DashboardSectionHeader({section,navigate}:{section:Exclude<DashboardSection,'home'>;navigate:Navigate}){
 return <header className="dash-section-header"><button onClick={()=>navigate('dashboard')} className="dash-back" type="button"><ArrowLeft size={18}/>Voltar ao Feed</button><h1 tabIndex={-1}>{labels[section]}</h1><p>{section==='guided'?'Movimento, técnica e orientação no seu ritmo.':'Sua força. Suas fichas. Seu progresso.'}</p></header>
}
function GuidedList({navigate,compact=false}:{navigate:Navigate;compact?:boolean}){
 return <div className={compact?'dash-program-grid':'dash-program-list'}>{GUIDED_PROGRAMS.map((p,i)=><button key={p.route} className={'dash-program-card '+(compact&&i===4?'last':'')} onClick={()=>navigate(p.route)} type="button" aria-label={p.name+' — '+p.goal+' — '+p.time+' — Abrir ficha'}>
  <img src={p.image} alt="" loading="lazy"/><span className="dash-program-copy"><strong>{p.name}</strong>{!compact&&<span>{p.goal}</span>}<small>{p.time}{!compact&&' · '+p.detail}</small>{!compact&&<b>Abrir ficha</b>}</span>{(!compact||i===4)&&<ChevronRight size={18} aria-hidden="true"/>}
 </button>)}</div>
}
export function GuidedSecondary({navigate}:{navigate:Navigate}){
 return <section className="dash-guided-page" aria-label="Programas guiados"><div className="dash-voice-banner"><Volume2 size={25}/><div><strong>Orientação durante o treino</strong><p>Demonstração e cronômetro sincronizados</p></div></div><GuidedList navigate={navigate}/></section>
}
export function DashboardHomeModes({style,navigate,workouts,start,loading=false,unavailable=false}:{style:DashboardStyle;navigate:Navigate;workouts:readonly Personal[];start:(id:string)=>void;loading?:boolean;unavailable?:boolean}){
 const open=(section:DashboardSection)=>navigate('dashboard',{dashboardSection:section});
 const personal=workouts.filter(w=>!w.is_public_admin&&!w.id.startsWith('temp-'));
 if(style==='C')return <section aria-label="Como quer treinar" className="dash-editorial-modes"><h2>Como quer treinar?</h2><p>Escolha seu caminho, sem perder o contexto.</p>
  <button type="button" onClick={()=>open('guided')} className="dash-editorial-entry dash-editorial-guided"><span><Volume2 size={18}/>RITMO E MOVIMENTO</span><strong>Guiados por voz</strong><small>Garmin · HIIT · Funcional<br/>Híbrido · GymPlan</small><i><ChevronRight size={22}/></i></button>
  <button type="button" onClick={()=>open('muscle')} className="dash-editorial-entry dash-editorial-muscle"><span><Dumbbell size={18}/>EVOLUA NA FORÇA</span><strong>Musculação</strong><small>Fichas pessoais e treinos próprios<br/>{loading?'Carregando suas fichas…':unavailable?'Acesse para tentar novamente':personal.length?personal.length+' '+(personal.length===1?'ficha':'fichas'):'Crie sua primeira ficha'}</small><i><ChevronRight size={22}/></i></button>
 </section>;
 if(style==='B')return <section className="dash-mode-selection" aria-label="Modalidade"><h2>Escolha a modalidade</h2><div className="dash-entry-grid">
  <button type="button" onClick={()=>open('guided')} className="dash-mode-entry selected"><Volume2 size={23}/><strong>Treinos guiados</strong><small>Por voz · 5 programas</small><b>Explorar <ChevronRight size={14}/></b></button>
  <button type="button" onClick={()=>open('muscle')} className="dash-mode-entry"><Dumbbell size={23}/><strong>Musculação</strong><small>Fichas e personalizados</small><b>Minhas fichas <ChevronRight size={14}/></b></button></div>
  <div className="dash-heading"><h2>Guiados por voz</h2><button type="button" onClick={()=>open('guided')}>Ver todos <ChevronRight size={15}/></button></div><GuidedList navigate={navigate}/>
 </section>;
 return <><section className="dash-compact-section" aria-label="Treinos guiados por voz"><div className="dash-heading"><h2>Treinos guiados por voz</h2><button type="button" onClick={()=>open('guided')}>Ver todos <ChevronRight size={15}/></button></div><p className="dash-section-sub"><Volume2 size={16}/>5 programas com demonstração</p><GuidedList navigate={navigate} compact/></section>
 <section className="dash-compact-section" aria-label="Musculação"><div className="dash-heading"><h2>Musculação</h2><button type="button" onClick={()=>open('muscle')}>Minhas fichas <ChevronRight size={15}/></button></div><div className="dash-personal-compact">
 {personal.slice(0,3).map(w=><button type="button" key={w.id} aria-label={'Abrir '+w.name} onClick={()=>start(w.id)}><strong>{w.name}</strong><small>{w.exercises_count==null?'Ficha pessoal':w.exercises_count+' exercícios'}</small></button>)}
 {!personal.length&&<span className="dash-empty-personal">{loading?'Carregando suas fichas…':unavailable?'Fichas indisponíveis. Acesse Minhas fichas para tentar novamente.':'Crie sua primeira ficha de musculação.'}</span>}
 <button type="button" aria-label="Criar nova ficha" onClick={()=>navigate('editor')} className="dash-new-ficha"><Plus size={23}/></button></div></section></>
}
export function EditorialCalendar({days,onCalendar}:{days:readonly CalendarDay[];onCalendar:()=>void}){
 return <section className="dash-week" aria-label="Sua semana"><div className="dash-heading"><h2>Sua semana</h2><button type="button" onClick={onCalendar}>Calendário <ChevronRight size={15}/></button></div>
 <div className="dash-calendar-grid">{days.map(day=><div key={day.id} className={'dash-day '+(day.isToday?'today ':'')+day.state} aria-label={day.dayName+' '+day.dayNum+(day.isToday?' — hoje':'')+(day.isCompleted?' — treino concluído':day.isPartial?' — sessão parcial':'')}><small>{day.dayName}</small><strong>{day.dayNum}</strong><span aria-hidden="true">{day.isCompleted?'✓':day.isPartial?'◑':day.isToday?'•':''}</span></div>)}</div>
 </section>
}
