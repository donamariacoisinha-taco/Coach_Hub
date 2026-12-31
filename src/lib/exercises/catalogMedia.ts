import { useRef, useState } from 'react';
import type { Exercise } from '../../types';
import { exerciseVideoKind } from '../../components/ExerciseMediaPreview';
import { approvedGymPlanLocalMedia } from './gymPlanMedia';

type CatalogMedia = Pick<Partial<Exercise>, 'id' | 'image_url' | 'static_frame_url' | 'thumbnail_url' | 'video_url'>;
export function resolveCatalogExerciseMedia(exercise: CatalogMedia) {
  const local = approvedGymPlanLocalMedia(exercise.video_url);
  const images = [...new Set([exercise.image_url, exercise.static_frame_url, exercise.thumbnail_url, local?.poster]
    .filter((source): source is string => typeof source === 'string' && !!source.trim()))];
  const video = exerciseVideoKind(exercise.video_url) ? exercise.video_url! : undefined;
  return { images, image: images[0] || '', video };
}

export function useCatalogExerciseMedia(exercise: CatalogMedia) {
  const sources = resolveCatalogExerciseMedia(exercise);
  const key = JSON.stringify([exercise.id, sources.images, sources.video]);
  const currentKey = useRef(key);
  currentKey.current = key;
  const [failures, setFailures] = useState<{ key: string; sources: string[] } | null>(null);
  const image = sources.images.find(source => failures?.key !== key || !failures.sources.includes(source)) || '';
  return {
    image, video: sources.video, available: !!(image || sources.video),
    onImageError: () => {
      if (image && currentKey.current === key) setFailures(prev => ({ key, sources: [...(prev?.key === key ? prev.sources : []), image] }));
    },
  };
}
