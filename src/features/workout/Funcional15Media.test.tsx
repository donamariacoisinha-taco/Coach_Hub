// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Funcional15Media, funcionalMediaCandidates, FUNCIONAL_IMAGE_FILES } from './Funcional15Media';
import { funcionalPlan, FUNCIONAL_STANDARD, FUNCIONAL_CHILD_POSE, type FuncionalPhase } from '../../domain/workout/funcional15';

describe('Demonstração do Funcional 15', () => {
  afterEach(cleanup);
  it('prioriza vídeo exato de corrida e flexão e conserva as seis ilustrações originais',()=>{
    const plan=funcionalPlan('high');
    const movements=plan.filter(p=>p.kind==='work'&&p.round===1).concat(plan.filter(p=>p.id==='cool-child'));
    expect(movements.map(p=>funcionalMediaCandidates(p,[]).find(c=>c.source==='local')?.url)).toEqual(FUNCIONAL_IMAGE_FILES.map(id=>'/funcional15-media/'+id+'.webp?v=realistic-20261226'));
    expect(funcionalMediaCandidates(movements[0],[])[0]).toMatchObject({url:'/hiit15-real/high-knees-v2.mp4',source:'real'});
    expect(funcionalMediaCandidates(movements[1],[])[0]).toMatchObject({url:'/funcional15-media/push-up-cc0-v1.mp4',source:'synthetic'});
    render(<Funcional15Media phase={movements[1]} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: Flexão de braços');
    expect(video.getAttribute('src')).toContain('push-up-cc0-v1.mp4');
    expect(screen.getByText(/Demonstração gerada por IA/)).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: Flexão de braços'}).getAttribute('src')).toContain('push-up.webp');
    expect(screen.getByText('Ilustração realista · posições de referência')).toBeTruthy();
  });
  it('não inventa mídia quando o catálogo troca por movimento parecido', () => {
    const movement={...FUNCIONAL_STANDARD[1],id:'catalog-push',name:'Flexão inclinada',image_url:'/exact-image.webp',video_url:undefined};
    const phase: FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:'',movement};
    expect(funcionalMediaCandidates(phase,[])).toEqual([{url:'/exact-image.webp',kind:'image',source:'catalog'}]);
    render(<Funcional15Media phase={phase} running catalog={[]} />);
    const image=screen.getByRole('img',{name:'Demonstração: Flexão inclinada'});
    fireEvent.error(image);
    expect(screen.getByText(/Imagem indisponível/)).toBeTruthy();
  });
  it('mantém a demonstração da volta à calma específica, mesmo com o relógio pausado', () => {
    const phase=funcionalPlan('moderate').find(p=>p.id==='cool-child')!;
    expect(phase.movement).toEqual(FUNCIONAL_CHILD_POSE);
    render(<Funcional15Media phase={phase} running={false} catalog={[]} />);
    expect(screen.getByAltText('Demonstração: Posição da criança').getAttribute('src')).toContain('childs-pose.webp');
  });
});
