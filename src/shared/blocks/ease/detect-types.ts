import type { SideIndex, View } from './types';

export type DetectPhotoInput = {
  view: View;
  sideIndex?: SideIndex;
  imageBase64: string;
  mimeType: string;
};

export type DetectRequestBody = {
  photos: DetectPhotoInput[];
};
