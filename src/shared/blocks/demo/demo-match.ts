import type { AssessPart } from '@/shared/blocks/ease/assessment';

import type { DemoProfile } from './demo-profile';

export type BarLevel = 1 | 2 | 3;

export function matchNeedKey(profile: DemoProfile): 'needBoth' | 'needFine' | 'needShoulder' | 'needNone' {
  const hand = profile.fineMotor === 'limited';
  const shoulder = profile.shoulder === 'limited';
  if (hand && shoulder) return 'needBoth';
  if (hand) return 'needFine';
  if (shoulder) return 'needShoulder';
  return 'needNone';
}

function bump(base: number, limited: boolean): BarLevel {
  return Math.min(3, Math.max(1, base + (limited ? 1 : 0))) as BarLevel;
}

export function abilityBarsFromParts(
  parts: AssessPart[],
  profile: DemoProfile
): Record<'fineMotor' | 'shoulder' | 'vision' | 'sit', BarLevel> {
  const fastening = parts.some((part) => part.dimension === 'fastening');
  const opening = parts.some((part) => part.dimension === 'opening');
  return {
    fineMotor: bump(fastening ? 2 : 1, profile.fineMotor === 'limited'),
    shoulder: bump(opening ? 2 : 1, profile.shoulder === 'limited'),
    vision: bump(fastening ? 2 : 1, profile.vision === 'limited'),
    sit: bump(opening ? 2 : 1, profile.shoulder === 'limited'),
  };
}

export function abilityBars(
  parts: AssessPart[],
  profile: DemoProfile
): Record<'fineMotor' | 'shoulder' | 'vision' | 'sit', BarLevel> {
  return abilityBarsFromParts(parts, profile);
}
