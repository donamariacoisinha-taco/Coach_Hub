import { describe,expect,it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gymplanPlan, GYMPLAN_CHOICES, GYMPLAN_MOBILITY, GYMPLAN_STANDARD, GYMPLAN_LEVELS, GYMPLAN_WORK_STATIONS, GYMPLAN_TOTAL_SECONDS, readGymplanPreference, saveGymplanPreference, readGymplanHistory, saveGymplanSession, defaultGymplanPreference } from './gymplan15';
import { readFuncionalPreference, readFuncionalHistory } from './funcional15';

function storage(){
 const data=new Map<string,string>();
 return { data, getItem:(key:string)=>data.get(key)??null, setItem:(key:string,value:string)=>{data.set(key,value);} };
}
describe('GymPlan 15 — circuito independente com fonte única',()=>{
 it('oferece 15 minutos totais em todos os níveis: 3 + 10 + 2, duas voltas de cinco',()=>{
  for(const level of GYMPLAN_LEVELS){
   const phases=gymplanPlan(level.id);
   expect(phases.reduce((s,p)=>s+p.seconds,0)).toBe(GYMPLAN_TOTAL_SECONDS);
   expect(phases.filter(p=>p.kind==='warmup').reduce((s,p)=>s+p.seconds,0)).toBe(180);
   expect(phases.filter(p=>p.kind==='cooldown').reduce((s,p)=>s+p.seconds,0)).toBe(120);
   expect(phases.filter(p=>p.kind==='work')).toHaveLength(GYMPLAN_WORK_STATIONS);
   expect(phases.filter(p=>p.kind==='work'||p.kind==='rest').reduce((s,p)=>s+p.seconds,0)).toBe(600);
   expect(phases.filter(p=>p.kind==='work').every(p=>p.seconds===level.work)).toBe(true);
   expect(phases.filter(p=>p.kind==='rest').every(p=>p.seconds===level.rest)).toBe(true);
   expect(phases.filter(p=>p.kind!=='rest').every(p=>p.movement?.video_url?.startsWith('/gymplan15-media/'))).toBe(true);
   expect(phases.filter(p=>p.kind==='rest').every(p=>!p.movement)).toBe(true);
  }
  expect(defaultGymplanPreference().level).toBe('moderate');
  expect(GYMPLAN_STANDARD.every(x=>x.impact==='Baixo')).toBe(true);
 });
 it('demonstrações correspondem aos 14 movimentos revisados, bytes intactos, origem exclusiva GymPlan v2.2.0 CC0',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../../../public/gymplan15-media/manifest.json',import.meta.url),'utf8'));
  const slugs=[...GYMPLAN_CHOICES,...GYMPLAN_MOBILITY].map(e=>e.id.split(':')[1]);
  expect(slugs).toHaveLength(14);expect(manifest.license).toBe('CC0-1.0');
  expect(manifest.clips.map((c:any)=>c.slug).sort()).toEqual([...slugs].sort());
  for(const clip of manifest.clips){
   expect(clip.sourceUrl).toBe('https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/'+clip.slug+'.mp4');
   expect(clip.catalogId).toMatch(/^[0-9a-f-]{36}$/i);
   expect(clip.originalSha256).toMatch(/^[0-9a-f]{64}$/);
   expect(clip.duration).toBeGreaterThan(3);
   for(const entry of [clip.video,clip.poster]){
    const bytes=readFileSync(new URL('../../../public/gymplan15-media/'+entry.file,import.meta.url));
    expect(bytes.length).toBe(entry.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
   }
  }
 });
 it('substituições ficam em ambas as voltas, fonte externa é rejeitada e a mídia adulterada é descartada',()=>{
  const replacement=GYMPLAN_CHOICES.find(e=>e.id==='gymplan15:dumbbell-walking-lunge')!;
  const selected=[replacement,...GYMPLAN_STANDARD.slice(1)];
  const mixed=gymplanPlan('high',selected);
  expect(mixed.filter(p=>p.kind==='work'&&p.station===1).map(p=>p.movement?.id)).toEqual([replacement.id,replacement.id]);
  const forged={...replacement,video_url:'https://wrong.test/clip.mp4'};
  expect(gymplanPlan('high',[forged,...selected.slice(1)]).find(p=>p.kind==='work')?.movement?.video_url).toBe(replacement.video_url);
  expect(gymplanPlan('high',[{...replacement,id:'other'},...selected.slice(1)]).find(p=>p.kind==='work')?.movement?.id).toBe(GYMPLAN_STANDARD[0].id);
 });
 it('histórico e preferência locais ficam separados por programa e usuário',()=>{
  const store=storage();
  const p={level:'veryHigh' as const,stations:[...GYMPLAN_STANDARD]};
  saveGymplanPreference(store,'alice',p);
  expect(readGymplanPreference(store,'alice').level).toBe('veryHigh');
  expect(readGymplanPreference(store,'bob').level).toBe('moderate');
  expect(readFuncionalPreference(store,'alice').stations[0].id).toMatch(/^funcional15:/);
  saveGymplanSession(store,'alice',{id:'x',completedAt:'2026-12-30T00:00:00Z',level:'veryHigh',names:GYMPLAN_STANDARD.map(e=>e.name),completedStations:3,status:'partial',effort:6});
  expect(readGymplanHistory(store,'alice')).toHaveLength(1);
  expect(readGymplanHistory(store,'bob')).toEqual([]);
  expect(readFuncionalHistory(store,'alice')).toEqual([]);
  expect([...store.data.keys()].every(key=>key.startsWith('kyron:gymplan15:'))).toBe(true);
 });
});
