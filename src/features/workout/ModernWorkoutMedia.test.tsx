// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {ModernWorkoutMedia} from './ModernWorkoutMedia';
afterEach(()=>{cleanup();vi.restoreAllMocks()});
it('mostra a mídia do exercício atual, preservando referência correta ao trocar e ao falhar',()=>{
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue(undefined),pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 const onPreview=vi.fn();
 const {rerender}=render(<ModernWorkoutMedia name="Agachamento" video="/a.mp4" image="/a.webp" onPreview={onPreview}/>);
 let video=screen.getByLabelText('Demonstração: Agachamento') as HTMLVideoElement;
 expect(video.getAttribute('src')).toBe('/a.mp4');expect(video.getAttribute('poster')).toBe('/a.webp');expect(video.muted&&video.loop).toBe(true);expect(play).toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Ver técnica de Agachamento'}));expect(onPreview).toHaveBeenCalledOnce();
 rerender(<ModernWorkoutMedia name="Remada" video="/b.mp4" image="/b.webp" onPreview={onPreview} running={false}/>);
 video=screen.getByLabelText('Demonstração: Remada') as HTMLVideoElement;
 expect(video.getAttribute('src')).toBe('/b.mp4');expect(pause).toHaveBeenCalled();
 fireEvent.error(video);expect(screen.getByAltText('Demonstração: Remada').getAttribute('src')).toBe('/b.webp');
 fireEvent.error(screen.getByAltText('Demonstração: Remada'));expect(screen.getByText('Demonstração ainda indisponível')).toBeTruthy();
 expect(screen.queryByText('Agachamento')).toBeNull();
});
