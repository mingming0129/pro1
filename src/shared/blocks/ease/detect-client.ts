import {
  emptyAssessment,
  sanitizeAssessment,
  type AssessProfile,
  type Assessment,
  UNSPECIFIED_PROFILE,
} from './assessment';
import type { DetectPhotoInput } from './detect-types';
import type { Photos, SideIndex } from './types';

const MAX_EDGE = 1536;
const JPEG_QUALITY = 0.85;

async function urlToJpegBase64(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('image fetch failed');
  }
  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('canvas unavailable');
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  const comma = dataUrl.indexOf(',');
  const imageBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  if (!imageBase64) {
    throw new Error('jpeg encode failed');
  }
  return { imageBase64, mimeType: 'image/jpeg' as const };
}

export async function detectAssessment(
  photos: Photos,
  profile: AssessProfile = UNSPECIFIED_PROFILE
): Promise<Assessment> {
  const payload: DetectPhotoInput[] = [];

  if (photos.front) {
    payload.push({
      view: 'front',
      ...(await urlToJpegBase64(photos.front)),
    });
  }
  if (photos.back) {
    payload.push({
      view: 'back',
      ...(await urlToJpegBase64(photos.back)),
    });
  }
  for (let index = 0; index < photos.sides.length; index += 1) {
    const src = photos.sides[index];
    if (!src) continue;
    payload.push({
      view: 'side',
      sideIndex: index as SideIndex,
      ...(await urlToJpegBase64(src)),
    });
  }

  if (payload.length === 0) {
    throw new Error('no photos');
  }

  const response = await fetch('/api/ease/detect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ photos: payload, profile }),
  });
  const result = (await response.json()) as {
    code: number;
    message?: string;
    data?: { assessment?: Assessment };
  };
  if (result.code !== 0) {
    throw new Error(result.message || 'detect failed');
  }
  return sanitizeAssessment(
    result.data?.assessment ?? emptyAssessment(profile),
    photos,
    profile
  );
}
