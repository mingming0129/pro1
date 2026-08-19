import type { Finding } from '@/shared/blocks/ease/types';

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

export function abilityBars(
  findings: Finding[],
  profile: DemoProfile
): Record<'fineMotor' | 'shoulder' | 'vision' | 'sit', BarLevel> {
  const features = new Set(findings.map((item) => item.feature));
  const fine =
    features.has('小扣子') || features.has('前拉链') || features.has('袖口');
  const shoulder = features.has('后拉链') || features.has('套头');
  return {
    fineMotor: bump(fine ? 2 : 1, profile.fineMotor === 'limited'),
    shoulder: bump(shoulder ? 2 : 1, profile.shoulder === 'limited'),
    vision: bump(fine ? 2 : 1, profile.vision === 'limited'),
    sit: bump(shoulder ? 2 : 1, profile.shoulder === 'limited'),
  };
}
