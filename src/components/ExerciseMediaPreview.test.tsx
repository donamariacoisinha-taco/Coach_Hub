// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import ExerciseMediaPreview from "./ExerciseMediaPreview";
import { afterEach } from "vitest";
afterEach(cleanup);
import { describe, it, expect } from 'vitest';
import { exerciseVideoKind, isGymPlanVideo } from './ExerciseMediaPreview';
describe('exercise media URLs', () => {
  const gymplan = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/barbell-bench-press.mp4';
  it('recognizes version-pinned CC0 video', () => {
    expect(exerciseVideoKind(gymplan)).toBe('native');
    expect(isGymPlanVideo(gymplan)).toBe(true);
  });
  it('preserves YouTube links without embedding', () => {
    expect(exerciseVideoKind('https://www.youtube.com/watch?v=abc')).toBe('youtube');
    expect(exerciseVideoKind('https://youtu.be/abc')).toBe('youtube');
  });
  it('rejects unsupported or insecure sources', () => {
    for(const value of ['javascript:fake.mp4', 'http://test.org/video.mp4', 'https://a:b@test.org/video.mp4', 'https://youtube.com.evil.invalid/watch']) expect(exerciseVideoKind(value)).toBeNull();
  });
});
describe('exercise preview controls', () => {
  const url='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/barbell-bench-press.mp4';
  it('shows muted loop with AI attribution and lets user view original image', () => {
    render(<ExerciseMediaPreview name="Supino" image="https://example.com/img.webp" video={url}/>);
    const video=screen.getByLabelText('Demonstração de Supino') as HTMLVideoElement;
    expect(video.muted && video.loop && video.playsInline && video.controls).toBe(true);
    expect(screen.getByText('Demonstração por IA · Gym Plan (CC0)')).toBeTruthy();
    fireEvent.click(screen.getByText('Ver imagem'));
    expect(screen.getByAltText('Supino')).toBeTruthy();
    fireEvent.click(screen.getByText('Ver vídeo'));
    fireEvent.error(screen.getByLabelText('Demonstração de Supino'));
    expect(screen.getByAltText('Supino')).toBeTruthy();
  });
  it('shows OwnGym individual source, license and edits while keeping the native player', () => {
    const url='https://kyron.uno/exercise-videos/owngym-v1/owngym-GrO65fd.mp4';
    render(<ExerciseMediaPreview name="Supino declinado" video={url}/>);
    const video=screen.getByLabelText('Demonstração de Supino declinado') as HTMLVideoElement;
    expect(video.muted && video.loop && video.playsInline && video.controls).toBe(true);
    expect(screen.getByRole('link',{name:'OwnGym exercise library'}).getAttribute('href')).toBe('https://assets.owngym.app/developers/');
    expect(screen.getByRole('link',{name:'CC BY 4.0'}).getAttribute('href')).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(screen.getByRole('link',{name:'Fonte original: Barbell Decline Bench Press'}).getAttribute('href')).toBe('https://owngym-assets.pages.dev/gifs/female/GrO65fd.gif');
    expect(screen.getByText(/GIF convertido em MP4 silencioso/)).toBeTruthy();
  });
  it('shows Pexels attribution for exact audited catalog video', () => {
    const url='https://kyron.uno/funcional15-media/childs-pose-pexels-v1.mp4';
    render(<ExerciseMediaPreview name="Postura da criança" video={url}/>);
    const video=screen.getByLabelText('Demonstração de Postura da criança') as HTMLVideoElement;
    expect(video.muted && video.loop && video.playsInline && video.controls).toBe(true);
    expect(screen.getByRole('link',{name:'Mikhail Nilov / Pexels'}).getAttribute('href')).toBe('https://www.pexels.com/video/side-view-of-an-elderly-man-doing-the-child-s-pose-7500544/');
    expect(screen.getByRole('link',{name:'Pexels License'}).getAttribute('href')).toBe('https://www.pexels.com/license/');
  });
  it('allows previously catalogued YouTube link without embedding or replacing image', () => {
    render(<ExerciseMediaPreview name="Supino" image="https://example.com/img.webp" video="https://youtu.be/abc"/>);
    expect(screen.getByAltText('Supino')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://youtu.be/abc');
  });
});

describe('unavailable preview assets', () => {
  const image = 'https://example.invalid/image.webp';
  const video = 'https://example.invalid/video.mp4';
  it('shows textual fallback when both video and image fail', () => {
    render(<ExerciseMediaPreview name="Supino" image={image} video={video}/>);
    fireEvent.error(screen.getByLabelText('Demonstração de Supino'));
    expect(screen.getByText('Vídeo indisponível; mostrando a imagem.')).toBeTruthy();
    fireEvent.error(screen.getByAltText('Supino'));
    expect(screen.queryByAltText('Supino')).toBeNull();
    expect(screen.queryByText('Vídeo indisponível; mostrando a imagem.')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Demonstração indisponível.');
  });
  it('returns to the working muted video if the selected image fails', () => {
    render(<ExerciseMediaPreview name="Supino" image={image} video={video}/>);
    fireEvent.click(screen.getByRole('button',{name:'Ver imagem'}));
    fireEvent.error(screen.getByAltText('Supino'));
    const fallback = screen.getByLabelText('Demonstração de Supino') as HTMLVideoElement;
    expect(fallback.muted).toBe(true);
    expect(fallback.getAttribute('poster')).toBeNull();
    expect(screen.getByText('Imagem indisponível; mostrando o vídeo.')).toBeTruthy();
    fireEvent.error(fallback);
    expect(screen.getByRole('status').textContent).toBe('Demonstração indisponível.');
  });
  it('resets media failures and toggles when the preview changes', () => {
    const {rerender}=render(<ExerciseMediaPreview name="Supino" image={image} video={video}/>);
    fireEvent.error(screen.getByLabelText('Demonstração de Supino'));
    fireEvent.error(screen.getByAltText('Supino'));
    rerender(<ExerciseMediaPreview name="Remada" image="https://example.invalid/other.webp" video="https://example.invalid/other.mp4"/>);
    const next=screen.getByLabelText('Demonstração de Remada') as HTMLVideoElement;
    expect(next.getAttribute('src')).toBe('https://example.invalid/other.mp4');
    expect(next.muted).toBe(true);
    expect(screen.queryByText('Demonstração indisponível.')).toBeNull();
  });
});
