import React from 'react';
import type { HybridPhase } from '../../domain/workout/hybrid15';

type Pt = [number, number];
type Limb = [Pt, Pt, Pt];
type Pose = { head: Pt; shoulder: Pt; hip: Pt; arms: [Limb, Limb]; legs: [Limb, Limb]; equipment?: 'chair' | 'bench' | 'bag' | 'wall' | 'mat'; bag?: Pt };
type Frame = { label: string; pose: Pose };
type Demo = { frames: [Frame, Frame]; cue: string };
const limb = (a: Pt, b: Pt, c: Pt): Limb => [a,b,c];
const standing: Pose = {head:[78,22],shoulder:[78,40],hip:[78,83],arms:[limb([78,40],[70,59],[69,78]),limb([78,40],[84,59],[86,78])],legs:[limb([78,83],[75,108],[74,132]),limb([78,83],[85,108],[88,132])]};
const march = (left: boolean): Pose => ({...standing,arms:left?[limb([78,40],[65,58],[49,53]),limb([78,40],[91,61],[96,76])]:[limb([78,40],[91,61],[96,76]),limb([78,40],[65,58],[49,53])],legs:left?[limb([78,83],[53,86],[56,111]),limb([78,83],[85,108],[88,132])]:[limb([78,83],[73,108],[74,132]),limb([78,83],[102,85],[106,110])]});
const squatStart: Pose = {...standing,head:[67,22],shoulder:[67,40],hip:[67,83],arms:[limb([67,40],[47,54],[32,53]),limb([67,40],[47,58],[33,57])],legs:[limb([67,83],[64,107],[65,132]),limb([67,83],[71,107],[72,132])],equipment:'chair'};
const squatEnd: Pose = {...squatStart,head:[58,53],shoulder:[62,69],hip:[91,91],arms:[limb([62,69],[43,73],[29,66]),limb([62,69],[45,77],[30,70])],legs:[limb([91,91],[57,101],[64,132]),limb([91,91],[63,103],[72,132])]};
const partial: Pose = {...squatEnd,head:[62,38],shoulder:[64,54],hip:[82,76],legs:[limb([82,76],[58,103],[64,132]),limb([82,76],[65,105],[72,132])],arms:[limb([64,54],[46,59],[32,57]),limb([64,54],[48,62],[34,60])],equipment:undefined};
const pushStart: Pose = {head:[58,24],shoulder:[69,41],hip:[91,78],arms:[limb([69,41],[47,54],[27,75]),limb([69,41],[48,57],[31,75])],legs:[limb([91,78],[110,106],[126,132]),limb([91,78],[116,106],[132,132])],equipment:'bench'};
const pushEnd: Pose = {head:[35,43],shoulder:[49,57],hip:[80,88],arms:[limb([49,57],[62,78],[27,75]),limb([49,57],[65,82],[31,75])],legs:[limb([80,88],[105,110],[126,132]),limb([80,88],[112,110],[132,132])],equipment:'bench'};
const rowStart: Pose = {head:[49,40],shoulder:[58,56],hip:[93,80],arms:[limb([58,56],[57,84],[58,104]),limb([58,56],[63,84],[64,104])],legs:[limb([93,80],[76,107],[85,132]),limb([93,80],[84,108],[94,132])],equipment:'bag',bag:[61,106]};
const rowEnd: Pose = {...rowStart,arms:[limb([58,56],[86,66],[75,84]),limb([58,56],[89,70],[80,84])],bag:[77,86]};
const bugStart: Pose = {head:[28,115],shoulder:[47,116],hip:[88,116],arms:[limb([47,116],[46,91],[46,67]),limb([47,116],[52,91],[52,67])],legs:[limb([88,116],[88,80],[117,80]),limb([88,116],[95,82],[124,82])],equipment:'mat'};
const bugEnd: Pose = {...bugStart,arms:[limb([47,116],[29,112],[11,108]),limb([47,116],[52,91],[52,67])],legs:[limb([88,116],[88,80],[117,80]),limb([88,116],[118,110],[146,106])]};
const sideStep: Pose = {...standing,arms:[limb([78,40],[54,55],[43,53]),limb([78,40],[102,55],[114,53])],legs:[limb([78,83],[57,108],[48,132]),limb([78,83],[100,108],[114,132])]};
const mobility: Pose = {...standing,arms:[limb([78,40],[54,34],[45,20]),limb([78,40],[102,34],[111,20])]};
const calfStart: Pose = {...standing,head:[63,24],shoulder:[67,41],hip:[78,83],arms:[limb([67,41],[44,51],[17,51]),limb([67,41],[45,55],[17,55])],legs:[limb([78,83],[61,107],[60,132]),limb([78,83],[100,108],[115,132])],equipment:'wall'};
const calfEnd: Pose = {...calfStart,head:[54,25],shoulder:[59,42],hip:[76,83],legs:[limb([76,83],[50,104],[60,132]),limb([76,83],[98,108],[115,132])],arms:[limb([59,42],[39,56],[17,51]),limb([59,42],[40,59],[17,55])]};
const quadStart: Pose = {...standing,arms:[limb([78,40],[46,55],[17,55]),limb([78,40],[84,61],[86,78])],equipment:'wall'};
const quadEnd: Pose = {...quadStart,arms:[limb([78,40],[46,55],[17,55]),limb([78,40],[101,70],[109,87])],legs:[limb([78,83],[75,108],[74,132]),limb([78,83],[85,108],[109,87])]};
const chestEnd: Pose = {...standing,arms:[limb([78,40],[50,44],[29,44]),limb([78,40],[106,44],[127,44])]};
const hamStart: Pose = {...standing,legs:[limb([78,83],[66,108],[52,132]),limb([78,83],[85,108],[92,132])]};
const hamEnd: Pose = {...hamStart,head:[47,43],shoulder:[59,55],hip:[78,83],arms:[limb([59,55],[61,75],[65,94]),limb([59,55],[76,75],[83,94])]};
const make = (a:Pose,b:Pose,l1:string,l2:string,cue:string):Demo => ({frames:[{label:l1,pose:a},{label:l2,pose:b}],cue});
const marching = make(march(true),march(false),'Joelho esquerdo','Joelho direito','Alterne os lados, mantendo um pé no chão.');
export const HYBRID_DEMOS: Record<string,Demo> = {
 'warm-1':marching,
 'warm-2':make(mobility,partial,'Mobilize os ombros','Agachamento curto','Faça círculos suaves com ombros e quadril; depois flexione pouco os joelhos.'),
 'warm-3':make(standing,sideStep,'Pés próximos','Passo lateral','Abra um pé para o lado, aproxime o outro e alterne; sem saltar.'),
 'station-1':make(squatStart,squatEnd,'Em pé','Toque na cadeira','Leve o quadril para trás; toque o assento sem despencar e volte.'),
 'station-2':make(pushStart,pushEnd,'Braços estendidos','Flexione os cotovelos','Use uma bancada firme; mantenha cabeça, tronco e pernas alinhados.'),
 'station-3':make(rowStart,rowEnd,'Braços abaixo','Puxe a mochila','Dobre pelo quadril, costas neutras; puxe os cotovelos para trás.'),
 'station-4':marching,
 'station-5':make(bugStart,bugEnd,'Braços e pernas elevados','Braço e perna opostos','Estenda lados opostos e retorne; alterne sem arquear a lombar.'),
 'cool-1':make(calfStart,calfEnd,'Apoie as mãos','Incline à frente','Calcanhar de trás no chão; troque de lado.'),
 'cool-2':make(quadStart,quadEnd,'Apoio firme','Segure o tornozelo','Joelhos próximos; sem puxar à força. Troque de lado.'),
 'cool-3':make(standing,chestEnd,'Relaxe os braços','Abra o peito','Abra suavemente os braços sem forçar os ombros.'),
 'cool-4':make(hamStart,hamEnd,'Um pé à frente','Incline pelo quadril','Costas neutras, joelho sem travar; troque de lado.'),
};
export function demoForPhase(phase: HybridPhase) {
  return HYBRID_DEMOS[phase.kind === 'work' ? 'station-' + phase.station : phase.id];
}
function PoseDrawing({pose,label}:{pose:Pose;label:string}) {
 const line=(l:Limb)=>l.map(p=>p.join(',')).join(' ');
 const [sx,sy]=pose.shoulder,[hx,hy]=pose.hip;
 const point=(p:Pt)=>p.join(',');
 return <svg viewBox="0 0 160 145" role="img" aria-label={label} className="block w-full max-h-[150px]">
  <rect width="160" height="145" rx="10" fill="#fff"/>
  <path d="M8 135H152" stroke="#cbd5e1" strokeWidth="1.5"/>
  {pose.equipment==='chair' && <g stroke="#64748b" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M91 94H126V54M97 94V132M123 94V132"/><path d="M126 75H113"/></g>}
  {pose.equipment==='bench' && <g fill="none" stroke="#64748b" strokeWidth="4" strokeLinecap="round"><path d="M8 77H39M12 78V133M35 78V133"/></g>}
  {pose.equipment==='wall' && <path d="M15 11V135" stroke="#64748b" strokeWidth="4"/>}
  {pose.equipment==='mat' && <path d="M8 131H153" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round"/>}
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
   <polyline points={line(pose.legs[1])} stroke="#657d9d" strokeWidth="9"/>
   <polyline points={line(pose.arms[1])} stroke="#b7876b" strokeWidth="7"/>
   <path d={'M'+point(pose.shoulder)+' L'+point(pose.hip)} stroke="#64748b" strokeWidth="20"/>
   <path d={'M'+(sx-5)+' '+(sy+3)+' L'+(hx-5)+' '+(hy-3)} stroke="#a3afbf" strokeWidth="6"/>
   <polyline points={line(pose.legs[0])} stroke="#2563a6" strokeWidth="10"/>
   <polyline points={line(pose.arms[0])} stroke="#d6a386" strokeWidth="8"/>
   {pose.legs.map((l,i)=><path key={i} d={'M'+(l[2][0]-6)+' '+l[2][1]+'h11'} stroke="#334155" strokeWidth="5"/>)}
   <path d={'M'+point(pose.head)+' L'+point(pose.shoulder)} stroke="#d6a386" strokeWidth="8"/>
  </g>
  <circle cx={pose.head[0]} cy={pose.head[1]} r="10" fill="#d6a386"/>
  <path d={'M'+(pose.head[0]-9)+' '+(pose.head[1]-2)+'a9 9 0 0 1 18 0'} fill="#334155"/>
  {pose.bag && <g transform={'translate('+pose.bag.join(' ')+')'}><path d="M-5 0V-5Q0 -9 5 -5V0" fill="none" stroke="#334155" strokeWidth="2"/><rect x="-10" y="0" width="20" height="21" rx="4" fill="#334155"/><path d="M-6 14H6" stroke="#94a3b8" strokeWidth="2"/></g>}
 </svg>
}
export default function Hybrid15Demonstration({phase}:{phase:HybridPhase}) {
 const demo=demoForPhase(phase);
 if(!demo) return null;
 return <figure aria-label={'Demonstração visual: '+phase.name} className="m-0 rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
  <figcaption className="mb-1 text-xs font-semibold text-slate-700">Demonstração visual · ilustração esquemática</figcaption>
  <div className="grid grid-cols-2 gap-2">
   {demo.frames.map(frame=><div key={frame.label} className="min-w-0 rounded-xl bg-white p-1"><PoseDrawing pose={frame.pose} label={frame.label}/><p className="text-center text-xs font-medium text-slate-700">{frame.label}</p></div>)}
  </div>
  <p className="mt-2 text-xs leading-relaxed text-slate-700">{demo.cue}</p>
 </figure>
}
