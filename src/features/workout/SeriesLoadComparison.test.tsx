// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { completedExerciseSets, cumulativeSetVolume } from '../../domain/workout/exerciseComparison';
import { SeriesActions, SeriesLoadComparison } from './SeriesLoadComparison';
afterEach(cleanup);

describe('Volume acumulado em resumo único do Clássico',()=>{
  const today=completedExerciseSets([{weight:30,reps:12},{weight:32.5,reps:10},{weight:50,reps:8}],new Set([0,1]));
  const last=[{number:1,weight:27.5,reps:10},{number:2,weight:30,reps:12},{number:3,weight:50,reps:12}];
  it('soma peso vezes repetições das séries feitas e exclui séries ainda não contabilizadas',()=>{
    expect(cumulativeSetVolume(today,last,1)).toEqual({total:360,lastTotal:275,count:1,preview:false});
    expect(cumulativeSetVolume(today,last,3)).toEqual({total:685,lastTotal:635,count:2,preview:false});
    render(<SeriesLoadComparison data={cumulativeSetVolume(today,last,2)} seriesNumber={2}/>);
    expect(screen.getByText('Atual 685 kg')).toBeTruthy();
    expect(screen.getByText('· Último 635 kg')).toBeTruthy();
    expect(screen.getByText('+50 kg')).toBeTruthy();
    expect(screen.getByText('Volume · série 2')).toBeTruthy();
    expect(document.querySelector('[data-volume-bar]')).toBeNull();
  });
  it('compara a prévia em edição sem somá-la duas vezes nem mexer no último treino',()=>{
    const logged=today.slice(0,1);
    const updated=cumulativeSetVolume(logged,last,2,{weight:'31,5',reps:'12'});
    expect(updated).toEqual({total:738,lastTotal:635,count:2,preview:true});
    expect(cumulativeSetVolume(today,last,2,{weight:'31,5',reps:'12'})).toEqual({total:685,lastTotal:635,count:2,preview:false});
    expect(cumulativeSetVolume([],last,1,{weight:'',reps:'12'})).toBeNull();
    expect(cumulativeSetVolume([],last,1,{weight:'30',reps:'2,5'})).toBeNull();
    render(<SeriesLoadComparison data={updated} seriesNumber={2}/>);
    expect(screen.getByText('Atual (prévia) 738 kg')).toBeTruthy();
  });
  it('não inventa zero nem compara totais com números diferentes de séries',()=>{
    expect(cumulativeSetVolume([],last,1)).toBeNull();
    render(<SeriesLoadComparison data={cumulativeSetVolume(today,[last[0]],2)} seriesNumber={2}/>);
    expect(screen.getByText('Atual 685 kg')).toBeTruthy();
    expect(screen.getByText('Sem série equivalente no último treino')).toBeTruthy();
    expect(screen.queryByText(/Último \d/)).toBeNull();
  });
  it('agrupa ações, fecha no Escape, preserva foco e executa a mesma ação',()=>{
    const history=vi.fn(), note=vi.fn();
    render(<SeriesActions number={1} dark={false} hasNote={false} actions={[{label:'Ver histórico',run:history},{label:'Adicionar nota',run:note}]}/>);
    const trigger=screen.getByRole('button',{name:'Opções da série 1'});
    expect(screen.queryByRole('button',{name:'Ver histórico'})).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(screen.getByRole('button',{name:'Ver histórico'}),{key:'Escape'});
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button',{name:'Adicionar nota'}));
    expect(note).toHaveBeenCalledOnce();
    expect(history).not.toHaveBeenCalled();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
