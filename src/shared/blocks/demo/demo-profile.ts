export type AbilityLevel = 'limited' | 'ok';

export type DemoProfile = {
  name: string;
  age: number;
  fineMotor: AbilityLevel;
  shoulder: AbilityLevel;
  oneHand: AbilityLevel;
  vision: AbilityLevel;
};

export const WANG_PROFILE: DemoProfile = {
  name: '王女士',
  age: 72,
  fineMotor: 'limited',
  shoulder: 'limited',
  oneHand: 'ok',
  vision: 'ok',
};

export const DEFAULT_DEMO_FRONT = '/ease/demo-jacket/front.png';
export const DEFAULT_DEMO_BACK = '/ease/demo-jacket/back.png';
export const DEFAULT_DEMO_PHOTO = DEFAULT_DEMO_FRONT;

export type AbilityKey = 'fineMotor' | 'shoulder' | 'oneHand' | 'vision';

export const ABILITY_KEYS: AbilityKey[] = [
  'fineMotor',
  'shoulder',
  'oneHand',
  'vision',
];

export function profileSummary(profile: DemoProfile, locale: string) {
  const limited: string[] = [];
  if (profile.fineMotor === 'limited') {
    limited.push(locale === 'en' ? 'hands' : '手部');
  }
  if (profile.shoulder === 'limited') {
    limited.push(locale === 'en' ? 'shoulders' : '肩部');
  }
  if (limited.length === 0) {
    return locale === 'en'
      ? `${profile.name} · typical range`
      : `${profile.name} · 活动大致正常`;
  }
  return locale === 'en'
    ? `${profile.name} · limited ${limited.join(' and ')}`
    : `${profile.name} · ${limited.join('与')}活动受限`;
}
