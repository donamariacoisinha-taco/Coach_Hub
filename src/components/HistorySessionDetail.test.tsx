// @vitest-environment jsdom
import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {HistorySessionDetail} from './HistorySessionDetail';
import type {SessionEntry, HistoryDetailLog} from '../domain/workout/historySessionDetail';
afterEach(cleanup);
const entry:SessionEntry={id:'qa',user_id:'guest',category_id:'qa-workout',category_name:'Peito e tríceps',created_at:'2026-12-30T12:00:00Z',completed_at:'2026-12-30T12:03:00Z',duration_minutes:3,exercises_count:2,partial:true,planned_sets:16,logged_sets:5};
const logs:HistoryDetailLog[]=[[40,10],[45,10],[50,9],[55,6],[27,8]].map(([weight_achieved,reps_achieved],i)=>({history_id:'qa',exercise_id:i<4?'chest':'arm',set_number:i<4?i+1:1,rpe:9,weight_achieved,reps_achieved,exercises:{name:i<4?'Crucifixo':'Tríceps',muscle_group:i<4?'Peito':'Braços'}}));
it('apresenta valores reais, barras por grupo e séries, sem comparação ou recorde enganoso',()=>{const onExercise=vi.fn();render(<HistorySessionDetail entry={entry} logs={logs} history={[entry]} pastLogs={[]} onExercise={onExercise}/>);expect(screen.getByText('1.846 kg')).toBeTruthy();expect(screen.getByText('43',{exact:true})).toBeTruthy();expect(screen.getByText('3 min')).toBeTruthy();expect(screen.getByText('9.0')).toBeTruthy();expect(screen.getByRole('img',{name:'Peito: 4 de 5 séries'})).toBeTruthy();expect(screen.getByRole('img',{name:/Carga registrada por série de Crucifixo: série 1: 40 kg.*série 4: 55 kg/})).toBeTruthy();expect(screen.getByText('Sessão parcial: comparação de volume indisponível.')).toBeTruthy();expect(screen.queryByText(/Novo recorde/)).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Ver evolução de Crucifixo'}));expect(onExercise).toHaveBeenCalledWith('chest');});


it('preserva registros ambíguos na tabela e sinaliza que não entram nos cálculos',()=>{render(<HistorySessionDetail entry={{...entry,partial:false,planned_sets:2,logged_sets:2}} logs={[logs[0],{...logs[0]}]} history={[entry]} pastLogs={[]} onExercise={()=>{}}/>);expect(screen.getByText(/2 registro\(s\) inválido/)).toBeTruthy();expect(screen.getAllByText('40 kg')).toHaveLength(2);expect(screen.getByText('Registros inválidos ou ambíguos: comparação indisponível.')).toBeTruthy();expect(screen.queryByText('800 kg')).toBeNull();});
