// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { completedExerciseSets, cumulativeSetLoad } from '../../domain/workout/exerciseComparison';
import { SeriesActions, SeriesLoadComparison } from './SeriesLoadComparison';
afterEach(cleanup);

describe('Soma de cargas no cartão clássico',()=>{
  const today=completedExerciseSets([{weight:30,reps:12},{weight:32.5,reps:10},{weight:50,reps:8}],new Set([0,1]));
  const last=[{number:1,weight:27.5,reps:10},{number:2,weight:30,reps:12},{number:3,weight:50,reps:12}];
  it('soma pesos feitos sem multiplicar por repetições ou incluir séries planejadas',()=>{
    expect(cumulativeSetLoad(today,last,1)).toEqual({total:30,lastTotal:27.5,count:1});
    expect(cumulativeSetLoad(today,last,3)).toEqual({total:62.5,lastTotal:57.5,count:2});
    render(<SeriesLoadComparison data={cumulativeSetLoad(today,last,2)}/>);
    expect(screen.getByText('Atual 62,5 kg')).toBeTruthy();
    expect(screen.getByText('Último treino 57,5 kg')).toBeTruthy();
    expect(screen.getByText('+5 kg')).toBeTruthy();
  });
  it('não inventa zero nem compara totais com números diferentes de séries',()=>{
    expect(cumulativeSetLoad([],last,1)).toBeNull();
    render(<SeriesLoadComparison data={cumulativeSetLoad(today,[last[0]],2)}/>);
    expect(screen.getByText('Atual 62,5 kg')).toBeTruthy();
    expect(screen.getByText('Sem série equivalente no último treino')).toBeTruthy();
    expect(screen.queryByText(/Último treino \d/)).toBeNull();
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
