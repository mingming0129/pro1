import type { Assessment } from '@/shared/blocks/ease/assessment';
import type { Photos } from '@/shared/blocks/ease/types';

import type { DemoProfile } from './demo-profile';

const KEY = 'unfold-demo-last-report';

export type DemoHistoryItem = {
  at: string;
  photo: string;
  photos: Photos;
  assessment: Assessment;
  profile: DemoProfile;
};

export function saveDemoHistory(item: DemoHistoryItem) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(item));
  } catch {
    // ignore quota
  }
}

export function loadDemoHistory(): DemoHistoryItem | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as DemoHistoryItem;
    if (!data?.assessment || !Array.isArray(data.assessment.parts)) return null;
    return data;
  } catch {
    return null;
  }
}
