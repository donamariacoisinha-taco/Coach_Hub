import {describe,it,expect} from 'vitest';
import {readTimedHistory,saveTimedHistory,hasIdentity,isCalories,isCount} from './timedHistory';
const guard=(v:unknown):v is {id:string}=>hasIdentity(v);
const makeStore=()=>{
 const m=new Map<string,string>();
 return {m,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v)}};
};
describe('local timed history safe reads and writes',()=>{
 it('retains malformed rows alongside valid data and upserts only the valid matching ID',()=>{
  const storage=makeStore();const key='ownerA';const raw=[null,{id:3},{id:'old'}];
  storage.setItem(key,JSON.stringify(raw));
  expect(readTimedHistory(storage,key,guard)).toEqual([{id:'old'}]);
  saveTimedHistory(storage,key,{id:'new'},guard);
  saveTimedHistory(storage,key,{id:'new'},guard);
  expect(readTimedHistory(storage,key,guard)).toEqual([{id:'new'},{id:'old'}]);
  expect(JSON.parse(storage.getItem(key)!)).toEqual([{id:'new'},...raw]);
  expect(readTimedHistory(storage,'ownerB',guard)).toEqual([]);
 });
 it.each(['{ malformed','{}','null'])('archives exact invalid raw %s before writing',raw=>{
  const storage=makeStore();storage.setItem('ownerA',raw);
  expect(readTimedHistory(storage,'ownerA',guard)).toEqual([]);
  saveTimedHistory(storage,'ownerA',{id:'new'},guard);
  expect(storage.getItem('ownerA:quarantine:0')).toBe(raw);
  expect(readTimedHistory(storage,'ownerA',guard)).toEqual([{id:'new'}]);
 });
 it('does not replace raw when quota blocks quarantine',()=>{
  const storage=makeStore();storage.setItem('ownerA','no json');
  expect(()=>saveTimedHistory({...storage,setItem:()=>{throw Error('quota')}},'ownerA',{id:'new'},guard)).toThrow('quota');
  expect(storage.getItem('ownerA')).toBe('no json');
 });
 it('validates optional metrics rather than fabricating values',()=>{
  expect(isCalories([80,99])).toBe(true);expect(isCalories([99,80])).toBe(false);
  expect(isCalories([null,2])).toBe(false);expect(isCount(undefined)).toBe(false);
  expect(isCount(0)).toBe(true);expect(isCount(Infinity)).toBe(false);
 });
});
