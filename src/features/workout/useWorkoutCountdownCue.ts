import { useEffect, useRef, useState } from 'react';

/** A five-second cue is independent of the workout clock; sound is opt-in. */
export function useWorkoutCountdownCue(phaseKey: string | undefined, remainingMs: number, running: boolean) {
  const [soundEnabled,setSoundEnabled]=useState(false);
  const context=useRef<AudioContext|null>(null);
  const announced=useRef<string|undefined>();
  const warning=Boolean(phaseKey && remainingMs>0 && remainingMs<=5000);
  function toggleSound(){
    if(soundEnabled){setSoundEnabled(false);return;}
    try{
      if(typeof window.AudioContext!=='function')return;
      const audio=(context.current as AudioContext|null)??new window.AudioContext();
      context.current=audio;
      void audio.resume().then(()=>setSoundEnabled(audio.state==='running')).catch(()=>setSoundEnabled(false));
    }catch{setSoundEnabled(false);}
  }
  useEffect(()=>{
    if(!warning){announced.current=undefined;return;}
    if(!running||!soundEnabled||!phaseKey||announced.current===phaseKey)return;
    const audio=context.current as AudioContext|null;
    if(!audio||audio.state!=='running')return;
    announced.current=phaseKey;
    try{
      const osc=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime;
      osc.type='sine';osc.frequency.value=780;
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.13,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+.16);
      osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+.18);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }catch{/* The visual warning always works even with unavailable audio. */}
  },[phaseKey,warning,running,soundEnabled]);
  useEffect(()=>()=>{void (context.current as AudioContext|null)?.close().catch(()=>{});},[]);
  return {warning,soundEnabled,toggleSound};
}
