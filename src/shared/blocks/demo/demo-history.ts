import type { Mark, Photos, Report } from '@/shared/blocks/ease/types';

import type { DemoProfile } from './demo-profile';

const KEY = 'unfold-demo-last-report';

export type DemoHistoryItem = {
  at: string;
  photo: string;
  marks: Mark[];
  photos: Photos;
  report: Report;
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
    return JSON.parse(raw) as DemoHistoryItem;
  } catch {
    return null;
  }
}
