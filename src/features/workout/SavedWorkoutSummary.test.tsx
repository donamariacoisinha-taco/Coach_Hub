// @vitest-environment jsdom
import React from 'react';
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import {SavedTimedSummary,SavedStrengthMetrics,summarizeSavedSets} from './SavedWorkoutSummary';
afterEach(cleanup);
it('resumo cronometrado representa apenas tempo registrado e deixa calorias ausentes quando desconhecidas',()=>{
 render(<SavedTimedSummary metrics={{activeSeconds:75,recoverySeconds:15,completed:3,planned:10,effort:7,partial:true}}/>);
 expect(screen.getByRole('img',{name:'1:15 de movimento, 0:15 de recuperação'})).toBeTruthy();
 expect(screen.getByText('1:30')).toBeTruthy();
 expect(screen.getByText('Não disponíveis')).toBeTruthy();
 const p=screen.getByRole('progressbar',{name:'Progresso das estações'}) as HTMLProgressElement;expect(p.value).toBe(30);
 expect((screen.getByRole('progressbar',{name:'Esforço de um a dez'}) as HTMLProgressElement).value).toBe(7);
});
it('gráficos de força usam apenas séries efetivamente registradas e volume por exercício',()=>{
 const logs=[{exercise_id:'a',exercise_name:'Remada',weight_achieved:20,reps_achieved:10,rpe:8},{exercise_id:'a',exercise_name:'Remada',weight_achieved:25,reps_achieved:8,rpe:9},{exercise_id:'b',exercise_name:'Flexão',weight_achieved:0,reps_achieved:12,rpe:7}];
 expect(summarizeSavedSets(logs)).toMatchObject({exercises:2,sets:3,reps:30,volume:400,effort:8});
 render(<SavedStrengthMetrics logs={logs}/>);
 expect(screen.getByRole('progressbar',{name:'Volume de Remada'})).toBeTruthy();
 expect((screen.getByRole('progressbar',{name:'Volume de Flexão'}) as HTMLProgressElement).value).toBe(0);
 expect(screen.getAllByText('400 kg').length).toBeGreaterThan(0);
});
