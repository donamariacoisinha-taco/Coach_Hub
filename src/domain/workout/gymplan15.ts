import { readTimedHistory, saveTimedHistory, isStationHistory } from './timedHistory';
import type { FuncionalExercise, FuncionalPhase, FuncionalPreference, FuncionalSession } from './funcional15';
import type { HiitLevel } from './hiit15';

export const GYMPLAN_TITLE = 'GymPlan 15 — Força e mobilidade';
export const GYMPLAN_DESCRIPTION = 'Circuito de corpo inteiro com demonstrações exclusivas da biblioteca GymPlan, halteres leves e colchonete.';
export const GYMPLAN_TOTAL_SECONDS = 900;
export const GYMPLAN_WORK_STATIONS = 10;
export const GYMPLAN_SOURCE = 'https://github.com/namnq/workout-free-videos/tree/v2.2.0';
export const GYMPLAN_LEVELS = [
  {id:'moderate', label:'Leve', work:25, rest:35, effort:'4–5/10'},
  {id:'high', label:'Moderada', work:30, rest:30, effort:'5–6/10'},
  {id:'veryHigh', label:'Alta', work:35, rest:25, effort:'6–7/10'},
] as const;

const movement = (slug:string, name:string, group:string, groupId:string, pattern:string, instruction:string, tips:string, equipment='Peso corporal', difficulty:FuncionalExercise['difficulty_level']='beginner', impact:'Baixo'|'Alto'='Baixo'):FuncionalExercise => ({
  id:'gymplan15:'+slug, name, muscle_group:group, muscle_group_id:groupId, movement_pattern:pattern,
  instructions:instruction, technical_tips:tips, equipment, difficulty_level:difficulty,
  type:equipment==='Peso corporal'?'bodyweight':'free_weight', training_goal:'endurance',
  tags:[group,'GymPlan','força e mobilidade'], is_active:true, intensity:'Moderada', impact,
  image_url:'/gymplan15-media/'+slug+'.webp', thumbnail_url:'/gymplan15-media/'+slug+'.webp',
  video_url:'/gymplan15-media/'+slug+'.mp4',
});

export const GYMPLAN_STANDARD:readonly FuncionalExercise[] = [
  movement('dumbbell-goblet-squat','Agachamento goblet','Pernas','pernas','squat','Segure um halter leve junto ao peito, desça levando o quadril para trás e retorne com controle.','Joelhos acompanham os pés; não force profundidade. Use carga leve.','Halter leve'),
  movement('push-up','Flexão de braços no solo','Peito','peito','push','Em prancha alta, flexione os cotovelos para baixar o peito e empurre até voltar.','Corpo alinhado e cotovelos em diagonal. Apoie os joelhos para facilitar.'),
  movement('bent-over-dumbbell-row','Remada curvada com halteres','Costas','costas','pull','Incline o tronco a partir do quadril, com joelhos macios; puxe os halteres em direção à cintura e desça com controle.','Coluna neutra, cotovelos próximos ao corpo. Não balance o tronco.','Halteres leves','intermediate'),
  movement('bodyweight-glute-bridge','Ponte de glúteo no chão','Pernas','pernas','hinge','Deite com joelhos flexionados e pés apoiados; eleve o quadril e desça devagar.','Contraia glúteos sem arquear a lombar. Use amplitude confortável.'),
  movement('lying-floor-leg-raise','Elevação de pernas deitado','Abdômen','abdomen','flexion','Deitado de costas, eleve as pernas com controle e desça apenas até onde a lombar fique confortável.','Flexione os joelhos para facilitar. Não force a amplitude nem prenda o ar.','Peso corporal','intermediate'),
];
export const GYMPLAN_ALTERNATIVES:readonly FuncionalExercise[] = [
  movement('dumbbell-walking-lunge','Passada caminhando','Pernas','pernas','lunge','Faça uma passada à frente, flexione os joelhos e retorne ao passo seguinte, alternando as pernas.','Use espaço livre e carga leve. Mantenha equilíbrio e amplitude confortável.','Halteres leves e espaço livre','intermediate'),
  movement('bodyweight-jump-squat','Agachamento com salto','Pernas','pernas','squat','Agache em amplitude confortável, impulsione-se e aterrisse suavemente.','Alternativa avançada, com impacto. Não escolha se não estiver acostumado a saltos. Nunca use carga.','Peso corporal','advanced','Alto'),
  movement('dumbbell-bench-press','Supino reto com halteres','Peito','peito','push','Deite num banco firme, com os pés apoiados; abaixe e empurre os halteres com controle.','Use carga leve, punhos alinhados, sem amplitude forçada.','Halteres leves e banco firme','intermediate'),
  movement('high-inverted-row','Remada invertida na barra','Costas','costas','pull','Embaixo de uma barra firmemente fixada, puxe o peito em direção à barra e desça com controle.','Só use barra/rack estáveis e apropriados. Ajuste a inclinação à sua capacidade.','Barra fixa baixa e rack','advanced'),
  movement('dumbbell-romanian-deadlift','Levantamento terra romeno com halteres','Pernas','pernas','hinge','Com halteres leves próximos às pernas, leve o quadril para trás e retorne à postura ereta.','Coluna neutra, joelhos macios. Não precisa tocar o chão.','Halteres leves','intermediate'),
  movement('glute-kick-back','Coice de glúteo em quatro apoios','Pernas','pernas','extension','Em quatro apoios, estenda um quadril levantando a perna flexionada, volte devagar e alterne os lados.','Troque de lado na metade do intervalo; não arqueie a lombar.'),
  movement('sit-up','Abdominal completo (sit-up)','Abdômen','abdomen','flexion','Deite com os joelhos dobrados e eleve o tronco com controle, depois retorne.','Mãos leves, sem puxar a cabeça. Faça amplitude menor se necessário.','Peso corporal','intermediate'),
];
export const GYMPLAN_MOBILITY:readonly FuncionalExercise[]=[
  movement('quadruped-extension-rotation','Rotação torácica em quatro apoios','Mobilidade','mobilidade','mobility','Apoie mãos e joelhos e faça uma rotação suave do tórax, alternando os lados.','Troque de lado na metade do tempo, sem forçar a coluna.'),
  movement('rocking-frog-stretch','Sapo dinâmico','Mobilidade','mobilidade','mobility','Em posição de quatro apoios, abra confortavelmente os joelhos e mova o quadril lentamente para trás e para frente.','Pare se sentir dor no joelho ou quadril; reduza a amplitude. Não force a abertura.'),
];

export const GYMPLAN_CHOICES:readonly FuncionalExercise[]=[...GYMPLAN_STANDARD,...GYMPLAN_ALTERNATIVES];
export function gymplanStation(raw:unknown):FuncionalExercise|undefined {
  if(!raw||typeof raw!=='object'||!('id' in raw))return undefined;
  return GYMPLAN_CHOICES.find(e=>e.id===raw.id);
}
export function gymplanStations(raw:unknown):FuncionalExercise[]{
  if(!Array.isArray(raw)||raw.length!==5)return [...GYMPLAN_STANDARD];
  const matched=raw.map(gymplanStation);
  return matched.every((e):e is FuncionalExercise=>!!e) ? matched : [...GYMPLAN_STANDARD];
}
export const defaultGymplanPreference=():FuncionalPreference=>({level:'moderate',stations:[...GYMPLAN_STANDARD]});
export function gymplanPlan(level:HiitLevel,stationList:readonly FuncionalExercise[]=GYMPLAN_STANDARD):FuncionalPhase[]{
  const selected=GYMPLAN_LEVELS.find(l=>l.id===level)||GYMPLAN_LEVELS[0];
  const stations=gymplanStations(stationList);
  const phase=(id:string,kind:FuncionalPhase['kind'],movement:FuncionalExercise,seconds:number,instruction?:string):FuncionalPhase=>({id,kind,name:movement.name,seconds,instruction:instruction||movement.instructions!,movement});
  const phases:FuncionalPhase[]=[
    phase('warm-1','warmup',GYMPLAN_MOBILITY[0],60),
    phase('warm-2','warmup',GYMPLAN_STANDARD[3],60,'Faça pontes de glúteo bem leves e controladas, respirando naturalmente.'),
    phase('warm-3','warmup',GYMPLAN_MOBILITY[1],60,'Mobilize o quadril sem forçar; depois levante devagar e prepare os halteres. Amplie o aquecimento se necessário.'),
  ];
  for(const round of [1,2]){
    stations.forEach((exercise,i)=>{
      const station=i+1,id='r'+round+'-s'+station;
      phases.push({...phase(id+'-work','work',exercise,selected.work),round,station});
      phases.push({id:id+'-rest',kind:'rest',name:'Recuperação',seconds:selected.rest,instruction:'Respire naturalmente e prepare a próxima estação. Pause se precisar de mais tempo.',round,station});
    });
  }
  phases.push(phase('cool-1','cooldown',GYMPLAN_MOBILITY[0],60,'Desacelere a respiração e mobilize suavemente o tórax. Troque de lado na metade do tempo.'));
  phases.push(phase('cool-2','cooldown',GYMPLAN_MOBILITY[1],60,'Mobilize o quadril em amplitude confortável, respirando naturalmente. Desacelere por mais tempo se precisar.'));
  return phases;
}

type StoragePort=Pick<Storage,'getItem'|'setItem'>;
const key=(user:string,section:string)=>'kyron:gymplan15:'+section+':v1:'+encodeURIComponent(user);
export function readGymplanPreference(storage:StoragePort,user:string):FuncionalPreference{
  if(!user)return defaultGymplanPreference();
  try{
    const value=JSON.parse(storage.getItem(key(user,'preferences'))||'null');
    if(!value||!GYMPLAN_LEVELS.some(l=>l.id===value.level))return defaultGymplanPreference();
    return {level:value.level,stations:gymplanStations(value.stations)};
  }catch{return defaultGymplanPreference();}
}
export function saveGymplanPreference(storage:StoragePort,user:string,pref:FuncionalPreference){
  if(!user)throw new Error('Sessão indisponível.');
  storage.setItem(key(user,'preferences'),JSON.stringify({level:pref.level,stations:gymplanStations(pref.stations)}));
}
function isGymplanSession(v: unknown): v is FuncionalSession { return isStationHistory(v); }
export function readGymplanHistory(storage:StoragePort,user:string):FuncionalSession[]{
  if (!user) return [];
  return readTimedHistory(storage, key(user,'history'), isGymplanSession);
}
export function saveGymplanSession(storage:StoragePort,user:string,session:FuncionalSession){
  if (!user) throw new Error('Sessão indisponível.');
  return saveTimedHistory(storage, key(user,'history'), session, isGymplanSession);
}
