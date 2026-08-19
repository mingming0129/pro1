import type { Feature, Finding } from '@/shared/blocks/ease/types';

import type { AbilityKey, DemoProfile } from './demo-profile';

const DRESS_ORDER: Feature[] = ['套头', '袖口', '前拉链', '小扣子', '后拉链'];

const FINE_FEATURES: Feature[] = ['小扣子', '前拉链', '袖口'];
const SHOULDER_FEATURES: Feature[] = ['后拉链', '套头'];

export function dressOrder(findings: Finding[]) {
  return [...findings].sort(
    (a, b) => DRESS_ORDER.indexOf(a.feature) - DRESS_ORDER.indexOf(b.feature)
  );
}

export function priorityOrder(findings: Finding[]) {
  const rank = { 难: 0, 中: 1 };
  const sizeRank = { small: 0, ok: 1, large: 2 };
  return [...findings].sort((a, b) => {
    const diff = rank[a.difficulty] - rank[b.difficulty];
    if (diff !== 0) return diff;
    return sizeRank[a.size ?? 'ok'] - sizeRank[b.size ?? 'ok'];
  });
}

export function hitsAbility(feature: Feature, key: AbilityKey) {
  if (key === 'fineMotor' || key === 'vision' || key === 'oneHand') {
    return FINE_FEATURES.includes(feature);
  }
  return SHOULDER_FEATURES.includes(feature);
}

export function wearerLimitedFor(feature: Feature, profile: DemoProfile) {
  if (FINE_FEATURES.includes(feature) && profile.fineMotor === 'limited') {
    return true;
  }
  if (SHOULDER_FEATURES.includes(feature) && profile.shoulder === 'limited') {
    return true;
  }
  return false;
}

export function joinLabels(items: string[], locale: string) {
  return items.join(locale === 'zh' ? '、' : ', ');
}
