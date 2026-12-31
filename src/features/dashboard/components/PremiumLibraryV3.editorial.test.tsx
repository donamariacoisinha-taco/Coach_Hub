// @vitest-environment jsdom
import React from 'react';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({navigate:vi.fn(),getProtocols:vi.fn(),getProtocolById:vi.fn(),cloneToUser:vi.fn()}));
vi.mock('../../../navigation/navigation',()=>({useNavigation:()=>({navigate:mocks.navigate})}));
vi.mock('../../../lib/api/premiumProtocolsApi',()=>({premiumProtocolsApi:mocks,getProtocolAccessType:(p:any)=>p.premium?'premium':'public'}));
vi.mock('../../../lib/api/PremiumProtocolRealtimeService',()=>({premiumProtocolRealtimeService:{subscribe:()=>()=>{}}}));
vi.mock('../../../lib/api/authApi',()=>({authApi:{getUser:vi.fn()}}));
import {PremiumLibraryV3,EditorialProtocolCard} from './PremiumLibraryV3';
afterEach(()=>{cleanup();vi.clearAllMocks()});
const fixture=(name:string,premium:boolean)=>({id:name,name,premium,description:'Descrição completa '+name,goal:'strength',difficulty:'beginner',frequency:3,duration_weeks:4,status:'published',workouts:[]});
it('keeps all five guided programs and their original routes and filters real database protocols',async()=>{
 mocks.getProtocols.mockResolvedValue([fixture('Público teste',false),fixture('Premium teste',true),{...fixture('Arquivado',false),status:'archived'}]);
 render(<PremiumLibraryV3 profile={null} onRefreshDashboard={()=>{}} onTabChange={()=>{}}/>);
 expect(await screen.findByText('Público teste')).toBeTruthy();
 const programs=screen.getAllByRole('button',{name:'Ver programa'});
 expect(programs).toHaveLength(5);
 programs.forEach((p,i)=>{fireEvent.click(p);expect(mocks.navigate).toHaveBeenLastCalledWith(['hybrid15','hiit15','funcional15','gymplan15','garmin15'][i])});
 expect(screen.queryByText('Premium teste')).toBeNull();expect(screen.queryByText('Arquivado')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/Premium/}));
 expect(screen.getByText('Premium teste')).toBeTruthy();expect(screen.queryByText('Público teste')).toBeNull();expect(screen.queryByRole('button',{name:'Ver programa'})).toBeNull();
 mocks.getProtocolById.mockResolvedValue(fixture('Premium teste',true));
 fireEvent.click(screen.getByRole('button',{name:'Ver Protocolo'}));expect(await screen.findByRole('button',{name:'Adicionar ao meu treino'})).toBeTruthy();
 expect(mocks.getProtocolById).toHaveBeenCalledWith('Premium teste');expect(mocks.cloneToUser).not.toHaveBeenCalled();
});
it('retains full descriptions, tags and equipment in native expandable details, and handles broken image',()=>{
 const onOpen=vi.fn();const {container}=render(<EditorialProtocolCard title="Híbrido" image="/test.png" duration="15 min" objective="Força" tags={['Iniciante','HIIT','3x/semana']} description="Texto original" equipment="Cadeira" label="Ver programa" onOpen={onOpen}/>);
 const detail=container.querySelector('details')!;expect(detail.open).toBe(false);
 fireEvent.click(detail.querySelector('summary')!); // native disclosure semantic remains keyboard accessible
 expect(detail.textContent).toContain('Texto original');expect(detail.textContent).toContain('Cadeira');expect(detail.textContent).toContain('3x/semana');
 fireEvent.error(container.querySelector('img')!);expect(container.querySelector('img')).toBeNull();expect(container.querySelector('.protocol-hero-placeholder')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Ver programa'}));expect(onOpen).toHaveBeenCalledTimes(1);
});
