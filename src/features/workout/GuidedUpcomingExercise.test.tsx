// @vitest-environment jsdom
import {render,fireEvent,screen,cleanup} from '@testing-library/react';
import {afterEach,describe,it,expect} from 'vitest';
import {GuidedUpcomingExercise,upcomingExercise} from './GuidedUpcomingExercise';
import type {HybridPhase} from '../../domain/workout/hybrid15';
afterEach(cleanup);
const phase=(id:string,kind:HybridPhase['kind'],name=id):HybridPhase=>({id,kind,name,seconds:30,instruction:''});
const plan=[phase('warm','warmup'),phase('station1','work'),phase('recovery','rest'),phase('pause','round-break'),phase('substitute','work'),phase('cooldown','cooldown'),phase('final-rest','rest')];
describe('upcoming exercise in final ten seconds',()=>{
 it('only appears in the last ten seconds with a genuine next movement',()=>{expect(upcomingExercise(plan,0,10001)).toBeUndefined();expect(upcomingExercise(plan,0,10000)?.phase.id).toBe('station1');expect(upcomingExercise(plan,0,0)).toBeUndefined();expect(upcomingExercise(plan,5,10000)).toBeUndefined();expect(upcomingExercise(plan,6,8000)).toBeUndefined();});
 it('skips one or multiple rests when showing exercise preview and marks after rest only on activity',()=>{expect(upcomingExercise(plan,1,10000)).toEqual({phase:plan[4],afterRest:true});expect(upcomingExercise(plan,2,10000)).toEqual({phase:plan[4],afterRest:false});expect(upcomingExercise(plan,3,10000)).toEqual({phase:plan[4],afterRest:false});expect(upcomingExercise(plan,4,10000)).toEqual({phase:plan[5],afterRest:false});});
 it('responds to current plan and timer rather than retaining stale paused/restarted/skip data',()=>{expect(upcomingExercise(plan,1,4200)?.phase.id).toBe('substitute');expect(upcomingExercise(plan,1,30000)).toBeUndefined();expect(upcomingExercise(plan,4,4200)?.phase.id).toBe('cooldown');expect(upcomingExercise(plan,1,4200)?.phase.id).toBe('substitute');});
 it('renders only a still poster and meaningful label, and degrades to text if missing or error',()=>{const {container,rerender}=render(<GuidedUpcomingExercise name="Exercício alternativo" poster="/approved.webp" afterRest/>);expect(screen.getByRole('status').getAttribute('aria-label')).toBe('Após o descanso: Exercício alternativo');expect(container.querySelector('video')).toBeNull();const image=container.querySelector('img')!;expect(image.getAttribute('src')).toBe('/approved.webp');fireEvent.error(image);expect(container.querySelector('img')).toBeNull();expect(screen.getByText('Exercício alternativo')).toBeTruthy();rerender(<GuidedUpcomingExercise name="Outro exercício" poster="/other.webp" afterRest={false}/>);expect(container.querySelector('img')?.getAttribute('src')).toBe('/other.webp');expect(screen.getByText('A seguir')).toBeTruthy();});
});
