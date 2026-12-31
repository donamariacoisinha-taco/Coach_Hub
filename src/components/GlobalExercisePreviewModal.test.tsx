// @vitest-environment jsdom
import React from 'react';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ExercisePreviewProvider,useExercisePreview} from '../context/ExercisePreviewContext';
import {GlobalExercisePreviewModal} from './GlobalExercisePreviewModal';

vi.mock('../services/athleteMemoryEngine',()=>({playHapticFeedback:vi.fn()}));
afterEach(cleanup);

function TestHarness({video=false}:{video?:boolean}) {
  const {openExercisePreview}=useExercisePreview();
  return <>
    <button onClick={()=>openExercisePreview('Supino','https://example.invalid/image.webp','Peito',video?'https://example.invalid/video.mp4':undefined)}>Ver demonstração</button>
    <button onClick={()=>openExercisePreview('Remada','https://example.invalid/other.webp','Costas')}>Outra demonstração</button>
    <GlobalExercisePreviewModal/>
  </>;
}
function mount(video=false){return render(<ExercisePreviewProvider><TestHarness video={video}/></ExercisePreviewProvider>)}

describe('global exercise preview',()=>{
  it('labels the modal, focuses the close button, traps focus, and returns focus on Escape',async()=>{
    mount(true);
    const opener=screen.getByRole('button',{name:'Ver demonstração'});
    opener.focus();fireEvent.click(opener);
    const dialog=screen.getByRole('dialog',{name:'Supino'});
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const close=within(dialog).getByRole('button',{name:'Fechar demonstração'});
    const last=within(dialog).getByRole('button',{name:'Ver imagem'});
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close,{key:'Tab',shiftKey:true});
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last,{key:'Tab'});
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close,{key:'Escape'});
    await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(()=>expect(document.activeElement).toBe(opener));
  });
  it('uses an honest fallback if an image-only preview fails and resets for the next image',async()=>{
    mount();
    const opener=screen.getByRole('button',{name:'Ver demonstração'});
    opener.focus();fireEvent.click(opener);
    let dialog=screen.getByRole('dialog',{name:'Supino'});
    fireEvent.error(within(dialog).getByAltText('Supino'));
    expect(within(dialog).queryByAltText('Supino')).toBeNull();
    expect(within(dialog).getByRole('status').textContent).toBe('Demonstração indisponível.');
    fireEvent.click(within(dialog).getByRole('button',{name:'Fechar demonstração'}));
    await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(()=>expect(document.activeElement).toBe(opener));
    fireEvent.click(screen.getByRole('button',{name:'Outra demonstração'}));
    dialog=screen.getByRole('dialog',{name:'Remada'});
    expect(within(dialog).getByAltText('Remada').getAttribute('src')).toBe('https://example.invalid/other.webp');
    expect(within(dialog).queryByRole('status')).toBeNull();
  });
});
