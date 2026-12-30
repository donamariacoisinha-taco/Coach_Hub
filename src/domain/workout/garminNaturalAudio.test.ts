import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const directory = 'public/garmin15-audio/natural-v2/';
type Speech = { start: number; end: number; cue: string };
type Entry = { file: string; duration: number; target_seconds: number; bytes: number; sha256: string; intentional_silence_seconds_at_minus42db: number[]; speech_segments: Speech[] };
const manifest = JSON.parse(readFileSync(directory+'manifest.json','utf8')) as {provider:string;voice:string;language:string;files:Entry[]};
describe('Garmin natural voice editorial assets', ()=>{
  it('preserves every phase and its clock-aligned announcements without removing the originals', ()=>{
    expect(manifest.voice).toBe('Fenrir');
    expect(manifest.provider).toBe('Elyvox');
    expect(manifest.files.map(x=>x.file)).toEqual(['s1.mp3','s2.mp3','s3.mp3','s4.mp3','s5.mp3','s6.mp3','s7.mp3','rest.mp3','final-rest.mp3']);
    for(const item of manifest.files){
      const seconds=item.file.startsWith('s')?60:30;
      expect(item.target_seconds).toBe(seconds);
      expect(item.duration).toBeCloseTo(seconds,1);
      const starts=item.speech_segments.map(x=>x.start);
      expect(starts).toContain(0);
      expect(starts).toContain(seconds-15);
      expect(starts).toContain(seconds-5);
      if(seconds===60)expect(starts).toContain(30);
      for(let i=0;i<item.speech_segments.length;i++){
        expect(item.speech_segments[i].end).toBeLessThan(seconds);
        if(i)expect(item.speech_segments[i].start-item.speech_segments[i-1].end).toBeGreaterThanOrEqual(2.7);
      }
      expect(item.intentional_silence_seconds_at_minus42db.filter(s=>s>=3&&s<=4.2).length).toBeGreaterThanOrEqual(3);
      expect(Math.max(...item.intentional_silence_seconds_at_minus42db)).toBeLessThan(7);
      const audio=readFileSync(directory+item.file);
      expect(audio.length).toBe(item.bytes);
      expect(createHash('sha256').update(audio).digest('hex')).toBe(item.sha256);
      expect(existsSync('public/garmin15-audio/continuous/'+item.file)).toBe(true);
    }
  });
});
