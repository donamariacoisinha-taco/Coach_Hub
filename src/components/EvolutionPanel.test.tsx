// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkoutHistory } from '../types';
const { fetchLogs } = vi.hoisted(() => ({ fetchLogs: vi.fn() }));
vi.mock('../lib/api/workoutApi', () => ({ workoutApi: { getEvolutionLogs: fetchLogs } }));
vi.mock('recharts', () => ({ ResponsiveContainer: ({ children }: any) => <div>{children}</div>, LineChart: ({ children }: any) => <div>{children}</div>, Line: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, CartesianGrid: () => null }));
import { EvolutionPanel } from './EvolutionPanel';
const recent = new Date(Date.now() - 86400000).toISOString();
const earlier = new Date(Date.now() - 2 * 86400000).toISOString();
const history = [{ id: 'a', completed_at: earlier }, { id: 'b', completed_at: recent }] as WorkoutHistory[];
const logs = [{ history_id: 'a', exercise_id: 'e1', exercise_name_snapshot: 'Supino', weight_achieved: 100, reps_achieved: 1 }, { history_id: 'b', exercise_id: 'e1', exercise_name_snapshot: 'Supino', weight_achieved: 90, reps_achieved: 10 }];
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('EvolutionPanel', () => {
  it('opens the exercise from summary and distinguishes record from last result', async () => {
    fetchLogs.mockResolvedValue(logs);
    const open = vi.fn();
    const view = render(<EvolutionPanel history={history} revision={0} mode="summary" onExercise={open} />);
    fireEvent.click(await screen.findByText('Supino'));
    expect(open).toHaveBeenCalled();
    view.rerender(<EvolutionPanel history={history} revision={0} mode="exercises" onExercise={open} />);
    expect(await screen.findByText('Melhor resultado no período')).toBeTruthy();
    expect(screen.getByText('-10 kg')).toBeTruthy();
    expect(screen.getByText('1.000 kg·reps')).toBeTruthy();
    fireEvent.click(screen.getByText('1RM estimado'));
    expect(screen.getByText(/Estimativa pela fórmula/)).toBeTruthy();
    expect(fetchLogs).toHaveBeenCalledTimes(1);
  });

  it('defaults to 90 days, retains distinct sessions, and filters metric-specific real points',async()=>{
    const iso=(days:number)=>new Date(Date.now()-days*86400000).toISOString();
    const h=[{id:'old',completed_at:iso(91)},{id:'mid',completed_at:iso(60)},{id:'same-a',completed_at:iso(2)},{id:'same-b',completed_at:iso(2)},{id:'body',completed_at:iso(1)}] as WorkoutHistory[];
    const rows=[{...logs[0],history_id:'old',weight_achieved:500},{...logs[0],history_id:'mid',weight_achieved:50},{...logs[0],history_id:'same-a',weight_achieved:55},{...logs[1],history_id:'same-b',weight_achieved:60},{...logs[1],history_id:'body',weight_achieved:0}];
    fetchLogs.mockResolvedValue(rows);
    const onSession=vi.fn(); const r=render(<EvolutionPanel history={h} revision={0} mode="exercises" onExercise={()=>{}} onSession={onSession}/>);
    await screen.findByText('Supino',{selector:'h3'});
    expect(screen.getByRole('button',{name:'90 dias'}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('3 registros reais desta métrica · 1 sem dados para o gráfico')).toBeTruthy();
    expect(r.container.querySelectorAll('[data-history-id]')).toHaveLength(3);
    expect(r.container.querySelector('[data-history-id="old"]')).toBeNull();
    expect(r.container.querySelector('[data-history-id="body"]')).toBeNull();
    const sameA=r.container.querySelector('[data-history-id="same-a"] button')!;
    fireEvent.click(sameA);expect(onSession).toHaveBeenCalledWith('same-a');
    fireEvent.click(screen.getByRole('button',{name:'Repetições por série'}));
    expect(screen.getByText('4 registros reais desta métrica')).toBeTruthy();
    expect(r.container.querySelectorAll('[data-history-id]')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button',{name:'30 dias'}));
    expect(screen.getByText('3 registros reais desta métrica')).toBeTruthy();
    expect(r.container.querySelector('[data-history-id="mid"]')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Tudo'}));
    expect(screen.getByText('5 registros reais desta métrica')).toBeTruthy();
  });
  it('shows an error and retries instead of presenting empty history', async () => {
    fetchLogs.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(logs);
    render(<EvolutionPanel history={history} revision={0} mode="summary" onExercise={() => {}} />);
    fireEvent.click(await screen.findByText('Tentar novamente'));
    expect(await screen.findByText('Supino')).toBeTruthy();
  });
  it('ignores a late response after the data revision changes', async () => {
    let resolveOld: (value: any) => void;
    fetchLogs.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; })).mockResolvedValueOnce(logs);
    const view = render(<EvolutionPanel history={history} revision={0} mode="summary" onExercise={() => {}} />);
    view.rerender(<EvolutionPanel history={history} revision={1} mode="summary" onExercise={() => {}} />);
    await screen.findByText('Supino');
    resolveOld!([]);
    await waitFor(() => expect(screen.getByText('Supino')).toBeTruthy());
  });
});

 it('não conta sessão contendo só logs inválidos na evolução', async()=>{
  fetchLogs.mockResolvedValue([logs[0],{...logs[1],reps_achieved:-2}]);
  render(<EvolutionPanel history={history} revision={0} mode="summary" onExercise={()=>{}}/>);
  const label=await screen.findByText('Sessões com séries');
  expect(label.parentElement?.textContent).toBe('Sessões com séries1');
 });
