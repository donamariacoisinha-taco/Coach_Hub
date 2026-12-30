import { estimateActiveHiitCalories, type HiitEnergy } from './hiit15Energy';

/** A corrected work/rest metabolic ratio is an estimate, not a measured
 * MET, heart rate, fitness classification or exercise prescription.
 * Source: Adult Compendium of Physical Activities, corrected METs,
 * https://pacompendium.com/corrected-mets/ (Harris–Benedict 1918).
 */
export type GarminEnergyProfile={weightKg?:number;heightCm?:number;age?:number;sex?:'male'|'female'};
export const validGarminWeight=(n:unknown):number|undefined=>{
 if(n===null||n===undefined||n==='')return;
 const value=Number(n);return Number.isFinite(value)&&value>=30&&value<=300?value:undefined;
};
export const normalizeGarminHeight=(n:unknown):number|undefined=>{
 if(n===null||n===undefined||n==='')return;
 let value=Number(n);if(value>=1.2&&value<=2.3)value*=100;
 return Number.isFinite(value)&&value>=120&&value<=230?Math.round(value):undefined;
};
export function garminProfileAge(n:unknown):number|undefined{
 const value=Number(n);return Number.isFinite(value)&&value>=19&&value<=78?value:undefined;
}
export function garminProfileSex(n:unknown):GarminEnergyProfile['sex']{
 const value=String(n??'').trim().toLowerCase();
 if(['male','masculino','m','homem'].includes(value))return 'male';
 if(['female','feminino','f','mulher'].includes(value))return 'female';
}
export function garminRestingKcal(p:GarminEnergyProfile):number|undefined{
 const w=validGarminWeight(p.weightKg),h=normalizeGarminHeight(p.heightCm),a=garminProfileAge(p.age);
 if(w===undefined||h===undefined||a===undefined||!p.sex||!['male','female'].includes(p.sex))return;
 const total=p.sex==='male'?66.4730+5.0033*h+13.7516*w-6.7550*a:655.0955+1.8496*h+9.5634*w-4.6756*a;
 return total>0&&Number.isFinite(total)?total:undefined;
}
export function garminRelativeIntensity(workEnergy:HiitEnergy,p:GarminEnergyProfile):[number,number]|undefined{
 const resting=garminRestingKcal(p),w=validGarminWeight(p.weightKg);
 if(resting===undefined||w===undefined||workEnergy.seconds<=0)return;
 const oxygenRest=resting/1440/5/w*1000;
 // Standard MET activity bands / individually predicted resting VO2.
 return [workEnergy.lowMetSeconds,workEnergy.highMetSeconds].map(n=>n/workEnergy.seconds*3.5/oxygenRest) as [number,number];
}
/** Active kcal = estimated gross exercise expenditure minus resting kcal
 * over the same elapsed time. Corrected ratio is NOT a calorie multiplier.
 * If personal fields are absent, retain Kyron's weight-only 1-MET baseline.
 */
export function estimateGarminActiveCalories(total:HiitEnergy,p:GarminEnergyProfile):[number,number]|undefined{
 const w=validGarminWeight(p.weightKg),resting=garminRestingKcal(p);
 if(w===undefined)return;
 if(resting===undefined)return estimateActiveHiitCalories(total,{weightKg:w});
 const grossPerMetSecond=3.5*w/200/60;
 return [total.lowMetSeconds,total.highMetSeconds].map(n=>Math.max(0,Math.round(n*grossPerMetSecond-resting/86400*total.seconds))) as [number,number];
}
