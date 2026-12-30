// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Funcional15Media, funcionalMediaCandidates, FUNCIONAL_IMAGE_FILES } from './Funcional15Media';
import { funcionalPlan, FUNCIONAL_STANDARD, FUNCIONAL_ALTERNATIVES, FUNCIONAL_CHILD_POSE, type FuncionalPhase } from '../../domain/workout/funcional15';

describe('Demonstração do Funcional 15', () => {
  afterEach(cleanup);
  it('prioriza vídeo exato de corrida e flexão e conserva as seis ilustrações originais',()=>{
    const plan=funcionalPlan('high');
    const movements=plan.filter(p=>p.kind==='work'&&p.round===1).concat(plan.filter(p=>p.id==='cool-child'));
    expect(movements.map(p=>funcionalMediaCandidates(p,[]).find(c=>c.source==='local')?.url)).toEqual(FUNCIONAL_IMAGE_FILES.map(id=>id==='cross-crunch'?'/funcional15-media/cross-crunch-positions-v2.webp':id==='hip-hinge'?'/funcional15-media/hip-hinge-positions-v2.webp':'/funcional15-media/'+id+'.webp?v=realistic-20261226'));
    expect(funcionalMediaCandidates(movements[0],[])[0]).toMatchObject({url:'/hiit15-real/high-knees-v6.mp4',source:'real'});
    expect(funcionalMediaCandidates(movements[1],[])[0]).toMatchObject({url:'/funcional15-media/push-up-cc0-v1.mp4',source:'synthetic'});
    render(<Funcional15Media phase={movements[1]} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: Flexão de braços');
    expect(video.getAttribute('src')).toContain('push-up-cc0-v1.mp4');
    expect(screen.getByText(/Demonstração gerada por IA/)).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: Flexão de braços'}).getAttribute('src')).toContain('push-up.webp');
    expect(screen.getByText('Ilustração realista · posições de referência')).toBeTruthy();
  });
  it('oferece o mountain climber convencional como substituição, sem alterar as estações padrão',()=>{
    expect(FUNCIONAL_STANDARD.some(m=>m.id==='funcional15:mountain-climbers')).toBe(false);
    const movement=FUNCIONAL_ALTERNATIVES.find(m=>m.id==='funcional15:mountain-climbers')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    expect(funcionalMediaCandidates(phase,[])[0]).toMatchObject({url:'/hiit15-real/mountain-climbers-muse-v2.mp4',poster:'/hiit15-real/mountain-climbers-muse-v2.webp',source:'synthetic'});
    expect(funcionalMediaCandidates(phase,[]).some(c=>c.url==='/hiit15-real/mountain-climbers-v1.mp4')).toBe(true);
    expect(funcionalMediaCandidates({...phase,movement:{...movement,id:'crossed',name:'Mountain climber cruzado'}},[]).some(c=>c.url.includes('mountain-climbers-muse'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: Mountain climber') as HTMLVideoElement;
    expect(video.muted&&video.loop).toBe(true);
    expect(screen.getByText(/Demonstração gerada por IA/)).toBeTruthy();
  });
  it('usa demonstração real de flexão pike, credita fonte e licença e conserva fallback',()=>{
    const phase=funcionalPlan('high').find(p=>p.movement?.id==='funcional15:pike-push-up')!;
    const demos=funcionalMediaCandidates(phase,[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/pike-push-up-wikimedia-v1.mp4',source:'real',poster:'/funcional15-media/pike-push-up-wikimedia-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toContain('pike-push-up.webp');
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+phase.name);
    expect(video.getAttribute('src')).toContain('pike-push-up-wikimedia-v1.mp4');
    expect(screen.getByText('Danielflefil — Pike Push Ups.gif').getAttribute('href')).toBe('https://commons.wikimedia.org/wiki/File:Pike_Push_Ups.gif');
    expect(screen.getByText('CC BY-SA 4.0').getAttribute('href')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(screen.getByText(/GIF convertido em MP4 e pôster WebP/)).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+phase.name}).getAttribute('src')).toContain('pike-push-up.webp');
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
    const video=screen.getByLabelText('Demonstração: Posição da criança');
    expect(video.getAttribute('src')).toContain('childs-pose-pexels-v1.mp4');
    expect(screen.getByText(/mantenha a posição confortável/)).toBeTruthy();
    expect(screen.getByText('Mikhail Nilov / Pexels')).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByAltText('Demonstração: Posição da criança').getAttribute('src')).toContain('childs-pose.webp');
  });
  it('demonstra a variante de flexão com joelhos apoiados, sem confundir flexão normal',()=>{
    const movement=FUNCIONAL_ALTERNATIVES.find(m=>m.id==='funcional15:knee-push-up')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    expect(funcionalMediaCandidates(phase,[])[0]).toMatchObject({url:'/funcional15-media/knee-push-up-owngym-v1.mp4',source:'anatomical'});
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+movement.name);
    expect(screen.getByText(/Animação 3D anatômica/)).toBeTruthy();
    expect(screen.getByText('OwnGym exercise library').getAttribute('href')).toBe('https://assets.owngym.app/developers/');
    expect(screen.getByText('CC BY 4.0').getAttribute('href')).toBe('https://creativecommons.org/licenses/by/4.0/');
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+movement.name}).getAttribute('src')).toContain('knee-push-up-owngym-v1.webp');
    expect(screen.getByText('OwnGym exercise library')).toBeTruthy();
  });
  it('prioriza animação 3D contralateral e mantém as posições de referência como fallback',()=>{
    const movement=FUNCIONAL_STANDARD.find(m=>m.id==='funcional15:cross-crunch')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    const demos=funcionalMediaCandidates(phase,[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/cross-crunch-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/cross-crunch-rocketbox-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toBe('/funcional15-media/cross-crunch-positions-v2.webp');
    expect(demos.some(d=>d.url.includes('/cross-crunch.webp'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+movement.name);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    expect(screen.getByText(/sem puxar o pescoço/)).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+movement.name}).getAttribute('src')).toContain('cross-crunch-positions-v2.webp');
    expect(screen.getByText('Posições de referência · geradas por IA')).toBeTruthy();
    expect(screen.queryByText('EM LOOP')).toBeNull();
  });
  it('prioriza a inclinação alternada animada e preserva as posições espelhadas como referência',()=>{
    const phase=funcionalPlan('high').find(p=>p.movement?.id==='funcional15:hip-hinge')!;
    const old={...phase.movement!,image_url:'/funcional15-media/hip-hinge.webp'};
    const demos=funcionalMediaCandidates({...phase,movement:old},[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/hip-hinge-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/hip-hinge-rocketbox-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toBe('/funcional15-media/hip-hinge-positions-v2.webp');
    expect(demos.some(d=>d.url.includes('/hip-hinge.webp'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+phase.name);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    expect(screen.getByText(/não precisa tocar o pé/)).toBeTruthy();
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+phase.name}).getAttribute('src')).toContain('hip-hinge-positions-v2.webp');
    expect(screen.getByText('Posições de referência · geradas por IA · lado oposto espelhado')).toBeTruthy();
    expect(screen.queryByText('EM LOOP')).toBeNull();
  });
  it('anima a dobradiça curta bilateral e preserva as posições CC0 sem atribuir inclinação alternada',()=>{
    const movement=FUNCIONAL_ALTERNATIVES.find(m=>m.id==='funcional15:short-hinge')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    const demos=funcionalMediaCandidates(phase,[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/short-hinge-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/short-hinge-rocketbox-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toBe('/funcional15-media/short-hinge-cc0-positions-v1.webp');
    expect(demos.some(d=>d.url.includes('/hip-hinge-rocketbox-v1')||d.url.includes('/hip-hinge-positions-v2'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+phase.name);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    expect(screen.getByText(/Variante curta bilateral/)).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+phase.name}).getAttribute('src')).toContain('short-hinge-cc0-positions-v1.webp');
    expect(screen.getByText(/Posições de referência · geradas por IA/)).toBeTruthy();
    expect(screen.getByText('CC0').getAttribute('href')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
    expect(screen.queryByText('EM LOOP')).toBeNull();
  });

  it('anima a alternativa abdominal curta sem misturar a amplitude alta e preserva as duas poses',()=>{
    const movement=FUNCIONAL_ALTERNATIVES.find(m=>m.id==='funcional15:gentle-cross-crunch')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    const demos=funcionalMediaCandidates(phase,[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/gentle-cross-crunch-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/gentle-cross-crunch-rocketbox-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toBe('/funcional15-media/gentle-cross-crunch-positions-v1.webp');
    expect(demos.some(d=>d.url.includes('/cross-crunch-positions-v2')||d.url.includes('/cross-crunch-rocketbox-v1'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    const video=screen.getByLabelText('Demonstração: '+phase.name);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    expect(screen.getByText(/não force a rotação/)).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    fireEvent.error(video);
    expect(screen.getByRole('img',{name:'Demonstração: '+phase.name}).getAttribute('src')).toContain('gentle-cross-crunch-positions-v1.webp');
    expect(screen.getByText('Posições de referência · geradas por IA')).toBeTruthy();
    expect(screen.queryByText('EM LOOP')).toBeNull();
  });
  it('anima a flexão em V de parede com amplitude curta e preserva as duas posições',()=>{
    const movement=FUNCIONAL_ALTERNATIVES.find(m=>m.id==='funcional15:wall-pike')!;
    const phase:FuncionalPhase={id:'custom',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
    const demos=funcionalMediaCandidates(phase,[]);
    expect(demos[0]).toMatchObject({url:'/funcional15-media/wall-pike-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/wall-pike-rocketbox-v1.webp'});
    expect(demos.find(d=>d.kind==='image')?.url).toBe('/funcional15-media/wall-pike-positions-v2.webp');
    expect(demos.some(d=>d.url.includes('/pike-push-up-wikimedia-v1'))).toBe(false);
    render(<Funcional15Media phase={phase} running={false} catalog={[]}/>);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    expect(screen.getByText(/flexão curta e pescoço neutro/)).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    fireEvent.error(screen.getByLabelText('Demonstração: '+phase.name));
    expect(screen.getByRole('img',{name:'Demonstração: '+phase.name}).getAttribute('src')).toContain('wall-pike-positions-v2.webp');
    expect(screen.getByText('Posições de referência · geradas por IA · flexão curta dos cotovelos')).toBeTruthy();
    expect(screen.queryByText('EM LOOP')).toBeNull();
  });

  it('todas as estações e alternativas próprias têm vídeo em primeiro lugar',()=>{
    const movements=[...FUNCIONAL_STANDARD,...FUNCIONAL_ALTERNATIVES,FUNCIONAL_CHILD_POSE];
    expect(movements).toHaveLength(12);
    for(const movement of movements){
      const phase:FuncionalPhase={id:'coverage',kind:'work',name:movement.name,seconds:40,instruction:movement.instructions!,movement};
      expect(funcionalMediaCandidates(phase,[])[0]?.kind,movement.id).toBe('video');
    }
  });

});
