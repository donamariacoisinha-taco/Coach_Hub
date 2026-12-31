// @vitest-environment jsdom
import React,{useRef,useState} from 'react';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {afterEach,it,expect,vi} from 'vitest';
import {useModalIsolation} from './useModalIsolation';
import {EndWorkoutScreen,ReviewWorkoutScreen,SavedWorkoutScreen} from '../features/workout/WorkoutFinalizationScreens';
afterEach(cleanup);
function Child({close}:{close:()=>void}){const ref=useRef<HTMLDivElement>(null);useModalIsolation(ref,true,close);return <div ref={ref} tabIndex={-1} role="alertdialog"><button onClick={close}>Cancel nested</button><button>Confirm nested</button></div>}
function Parent({close}:{close:()=>void}){const ref=useRef<HTMLDivElement>(null);const [nested,setNested]=useState(false);useModalIsolation(ref,true,close);return <div ref={ref} tabIndex={-1} role="dialog"><button onClick={close}>Close</button><button onClick={()=>setNested(true)}>Open nested</button>{nested&&<Child close={()=>setNested(false)}/>}</div>}
it('inerts background, traps Tab and restores opener on Escape, including nested dialog',async()=>{
 const action=vi.fn();
 function App(){const [show,setShow]=useState(false);return <><button onClick={()=>setShow(true)}>Open</button><button onClick={action}>Change load</button><section inert>Already inert</section>{show&&<Parent close={()=>setShow(false)}/>}</>}
 render(<App/>);const opener=screen.getByText('Open'),behind=screen.getByText('Change load');opener.focus();fireEvent.click(opener);
 expect(behind.hasAttribute('inert')).toBe(true);expect(document.activeElement).toBe(screen.getByText('Close'));
 behind.focus();expect(document.activeElement).toBe(screen.getByText('Close'));
 const nested=screen.getByText('Open nested');nested.focus();fireEvent.click(nested);
 expect(nested.hasAttribute('inert')).toBe(true);expect(document.activeElement).toBe(screen.getByText('Cancel nested'));
 screen.getByText('Confirm nested').focus();fireEvent.keyDown(document.activeElement!,{key:'Tab'});expect(document.activeElement).toBe(screen.getByText('Cancel nested'));
 fireEvent.keyDown(document.activeElement!,{key:'Escape'});await waitFor(()=>expect(document.activeElement).toBe(nested));expect(behind.hasAttribute('inert')).toBe(true);
 fireEvent.keyDown(document.activeElement!,{key:'Escape'});await waitFor(()=>expect(document.activeElement).toBe(opener));expect(behind.hasAttribute('inert')).toBe(false);expect(screen.getByText('Already inert').hasAttribute('inert')).toBe(true);expect(action).not.toHaveBeenCalled();
});
const endProps={dark:false,title:'Encerrar treino?',partial:true,volume:50,pending:[],canSave:true,busy:false,canUndo:false,canReview:false,onSave:vi.fn(),onContinue:vi.fn(),onUndo:vi.fn(),onDiscard:vi.fn(),onReview:vi.fn()};
it('finalization captures focus and Escape continues; nested discard blocks parent actions',async()=>{
 function App(){const [show,setShow]=useState(false);return <><button onClick={()=>setShow(true)}>Open final</button><button>Increase load</button>{show&&<EndWorkoutScreen {...endProps} onContinue={()=>setShow(false)}/>}</>}
 render(<App/>);const opener=screen.getByText('Open final');opener.focus();fireEvent.click(opener);const dialog=screen.getByRole('dialog',{name:'Interromper treino'});expect(dialog.contains(document.activeElement)).toBe(true);
 const discard=screen.getByRole('button',{name:'Descartar'});discard.focus();fireEvent.click(discard);const confirmation=screen.getByRole('alertdialog');expect(confirmation.contains(document.activeElement)).toBe(true);
 expect(discard.closest('[inert]')).toBeTruthy();fireEvent.keyDown(document.activeElement!,{key:'Escape'});await waitFor(()=>expect(document.activeElement).toBe(discard));expect(screen.queryByRole('alertdialog')).toBeNull();
 fireEvent.keyDown(document.activeElement!,{key:'Escape'});await waitFor(()=>expect(document.activeElement).toBe(opener));expect(screen.queryByRole('dialog')).toBeNull();
});
it('saved destination stays open on Escape but traps focus (must choose explicit option)',()=>{
 render(<><button>Behind</button><SavedWorkoutScreen dark volume={20} diffs={[]} choice="data" onChoice={vi.fn()} newName="" onName={vi.fn()} onConfirm={vi.fn()} busy={false}/></>);
 const dlg=screen.getByRole('dialog');expect(dlg.contains(document.activeElement)).toBe(true);screen.getByText('Behind').focus();expect(dlg.contains(document.activeElement)).toBe(true);fireEvent.keyDown(document.activeElement!,{key:'Escape'});expect(screen.getByRole('dialog')).toBeTruthy();
});
