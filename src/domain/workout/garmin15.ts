import { readTimedHistory, saveTimedHistory, hasIdentity, isDate, isCount } from './timedHistory';
import type { HybridPhase } from './hybrid15';
export type GarminMove = {name:string; instruction:string; cue:string; media?:{video?:string;poster:string;credit:string;approximate?:string;generated?:boolean;fallback?:{video?:string;poster:string;credit:string}}; confirm?:boolean};
export const GARMIN_MOVES:GarminMove[]=[
  {name:'Agachamento',instruction:'Pés firmes no chão. Leve o quadril para trás, flexione os joelhos e volte com controle.',cue:'Mantenha os joelhos alinhados aos pés e respire.',media:{video:'/garmin15-media/bodyweight-squat-flow-v1.mp4',poster:'/garmin15-media/bodyweight-squat-flow-v1.webp',credit:'Demonstração gerada por IA · Kyron / Google Flow',generated:true,fallback:{video:'/hiit15-real/squat-v3.mp4',poster:'/hiit15-real/squat-v3.webp',credit:'Polina Tankilevitch / Pexels — https://www.pexels.com/video/women-working-out-6525498/'}}},
  {name:'Elevação de pernas deitado',instruction:'Deite de costas, mantenha a cabeça apoiada e eleve as pernas com controle. Abaixe somente até onde consegue manter a lombar estável; dobre os joelhos se precisar.',cue:'Não arqueie a lombar, evite impulso e respire naturalmente.',media:{video:'/gymplan15-media/lying-floor-leg-raise.mp4',poster:'/gymplan15-media/lying-floor-leg-raise.webp',credit:'Demonstração por IA · GymPlan / namnq · CC0 — https://github.com/namnq/workout-free-videos/tree/v2.2.0',generated:true,fallback:{poster:'/gymplan15-media/lying-floor-leg-raise.webp',credit:'Imagem da demonstração GymPlan / namnq · CC0'}}},
  {name:'Alternância de pernas cruzada',instruction:'Em prancha alta, leve um joelho em direção ao cotovelo oposto e alterne os lados.',cue:'Mantenha os braços firmes, o abdômen ativo e controle a rotação do quadril.',media:{video:'/garmin15-media/crossclimber-muse-provisional-v1.mp4',poster:'/garmin15-media/crossclimber-muse-provisional-v1.webp',credit:'Demonstração aproximada gerada por IA · Kyron / Muse AI',generated:true,approximate:'Vídeo aproximado: joelhos à frente. Na técnica cruzada, leve cada joelho ao cotovelo oposto.',fallback:{poster:'/garmin15-media/crossclimber.png',credit:'Referência ilustrada da técnica cruzada gerada por IA para o Kyron, duas posições.'}}},
  {name:'Agachamento do prisioneiro',instruction:'Com as mãos atrás da cabeça sem puxar o pescoço, flexione quadris e joelhos e retorne à posição ereta.',cue:'Cotovelos abertos, peito elevado e pés firmes.',media:{video:'/garmin15-media/prisoner-squat-flow-v1.mp4',poster:'/garmin15-media/prisoner-squat-flow-v1.webp',credit:'Demonstração gerada por IA · Kyron / Google Flow',generated:true,fallback:{poster:'/garmin15-media/prisoner.png',credit:'Ilustração realista gerada por IA para o Kyron, duas posições.'}}},
  {name:'Agachamento e chute lateral',instruction:'Agache; ao subir, eleve uma perna lateralmente com controle. Volte à base e alterne o lado.',cue:'Não force a altura do chute; mantenha o equilíbrio.',media:{video:'/garmin15-media/squat-sidekick-flow-v1.mp4',poster:'/garmin15-media/squat-sidekick-flow-v1.webp',credit:'Demonstração gerada por IA · Kyron / Google Flow',generated:true,fallback:{poster:'/garmin15-media/sidekick.png',credit:'Ilustração realista gerada por IA para o Kyron, duas posições.'}}},
  {name:'Agachamento com saltos e inclinação lateral',instruction:'Desloque-se com um salto curto, aterrisse suave, agache e alcance a mão em direção ao pé desse lado. Alterne a direção.',cue:'Mantenha os joelhos alinhados e faça o alcance só até onde tiver controle.',media:{video:'/garmin15-media/sidejump-illustrated-v1.mp4',poster:'/garmin15-media/sidejump-illustrated-v1.webp',credit:'Animação ilustrativa de 16 poses geradas por IA · Kyron',generated:true,fallback:{poster:'/garmin15-media/sidejump.png',credit:'Ilustração realista gerada por IA para o Kyron, duas posições.'}}},
  {name:'Burpee',instruction:'Agache, apoie as mãos no chão, vá à posição de prancha e retorne. Finalize com salto se estiver preparado.',cue:'Controle a transição e interrompa se perder a técnica.',media:{video:'/garmin15-media/burpee-flow-v1.mp4',poster:'/garmin15-media/burpee-flow-v1.webp',credit:'Demonstração gerada por IA · Kyron / Google Flow',generated:true,fallback:{video:'/hiit15-real/burpees-v3.mp4',poster:'/hiit15-real/burpees-v3.webp',credit:'Pavel Danilyuk / Pexels — https://www.pexels.com/video/a-man-doing-burpees-8858142/'}}},
];
export type GarminPhase=HybridPhase & {movement?:GarminMove};
export const GARMIN_TOTAL=900;
export const GARMIN_STATIONS=14;
export function garminPlan():GarminPhase[]{
 return [1,2].flatMap(round=>[
  ...GARMIN_MOVES.map((movement,i):GarminPhase=>({id:'r'+round+'-s'+(i+1),kind:'work',name:movement.name,instruction:movement.instruction,seconds:60,round,station:i+1,movement})),
  {id:'r'+round+'-rest',kind:'rest' as const,name:'Descanso',instruction:'Recupere o fôlego e hidrate-se se precisar.',seconds:30,round}
 ]);
}
export function garminCue(phase:GarminPhase,remaining:number):{key:string;text:string}|undefined{
 if(remaining<=0)return;
 if(remaining<=5)return{key:'5',text:'Faltam cinco segundos.'};
 if(remaining<=15)return{key:'15',text:'Faltam quinze segundos. Continue no seu ritmo.'};
 if(phase.kind==='rest')return{key:'start',text:phase.round===2?'Último descanso. Recupere o fôlego.':'Descanso de trinta segundos. Recupere o fôlego.'};
 if(remaining<=30)return{key:'30',text:'Metade do tempo. '+phase.movement?.cue};
 return{key:'start',text:phase.name+'. '+phase.instruction};
}
export type GarminSession={id:string;date:string;elapsedSeconds:number;completedStations:number;effort:number|null;status?:'complete'|'partial';calories:[number,number]|null;activeSeconds?:number;recoverySeconds?:number};
function isGarminSession(v: unknown): v is GarminSession { return hasIdentity(v) && isDate(v.date) && isCount(v.elapsedSeconds) && isCount(v.completedStations) && (v.effort===null || isCount(v.effort)); }
export function readGarminHistory(storage:Pick<Storage,'getItem'>,user:string):GarminSession[]{
  if (!user) return [];
  return readTimedHistory(storage, 'kyron:garmin15:history:v1:'+encodeURIComponent(user), isGarminSession);
}
export function saveGarminSession(storage:Pick<Storage,'getItem'|'setItem'>,user:string,s:GarminSession){
  if (!user) throw new Error('Sessão indisponível.');
  return saveTimedHistory(storage, 'kyron:garmin15:history:v1:'+encodeURIComponent(user), s, isGarminSession);
}
