// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {it,expect,vi,afterEach} from 'vitest';
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:vi.fn(),goBack:vi.fn()})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:any)=>unknown)=>s({session:{user:{id:'guest-synthetic'}}})}));
vi.mock('../../store/userStore',()=>({useUserStore:(s:(v:any)=>unknown)=>s({profile:null})}));
import Garmin15, {Garmin15History} from './Garmin15';
import {garminPlan,readGarminHistory} from '../../domain/workout/garmin15';
import {writeGuidedResume} from '../../domain/workout/guidedResume';
import {plannedHiitEnergy} from '../../domain/workout/hiit15Energy';
afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks()});
it('Garmin partial with all 14 stations preserves actual partial status',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
 const plan=garminPlan();
 const energy=plannedHiitEnergy(plan.map(({movement,...phase})=>phase),'moderate');
 // 14 work stations completed, but last 30s rest not finished. User chose early termination.
 writeGuidedResume(localStorage,'guest-synthetic',{
   mode:'garmin15',id:'partial-14',screen:'summary',clock:{index:plan.length-1,endAt:null,remainingMs:30000,completedWork:plan.filter(p=>p.kind==='work').map(p=>p.id),recordedMs:{active:840000,recovery:30000}},
   energy:{seconds:870,lowMetSeconds:energy.lowMetSeconds-45,highMetSeconds:energy.highMetSeconds-90},
   level:'moderate',theme:'light',weight:70,effort:7,endedEarly:true,sound:false
 });
 render(<Garmin15/>);await act(async()=>{});
 expect(screen.getByText(/Sessão recuperada. Revise/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Salvar sessão'}));
 expect(screen.getByText(/Sessão parcial/i)).toBeTruthy();
 const data=readGarminHistory(localStorage,'guest-synthetic');
 expect(data).toHaveLength(1);expect(data[0].completedStations).toBe(14);expect(data[0].activeSeconds).toBe(840);expect(data[0].recoverySeconds).toBe(30);
 expect(data[0].calories?.[0]).toBeGreaterThan(0);expect(data[0].status).toBe('partial');
 cleanup();const history=render(<Garmin15History/>);await act(async()=>{});
 expect(history.container.textContent).toMatch(/14\/14 estações/);expect(history.container.textContent).toMatch(/Parcial/);

});
