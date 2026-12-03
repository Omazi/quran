import type { ReciterId } from '@/domain/audio';

/**
 * The star of each voice, {points / step}, as the validated mockup drew it (comprendre-ecouter,
 * `RECITERS` of s-ce.js; owner's question 18, answer A: one fixed seal per reciter). The seal is
 * the reciter's picture everywhere: no photograph of a person (owner's decision, 3 December 2026).
 */
export const RECITER_SEALS: Readonly<Record<ReciterId, { points: number; step: number }>> = {
  'maher-al-muaiqly': { points: 8, step: 3 },
  'abdurrahman-as-sudais': { points: 10, step: 3 },
  'saud-ash-shuraim': { points: 12, step: 5 },
  'mishary-alafasy': { points: 10, step: 4 },
  'mahmoud-khalil-al-husary': { points: 8, step: 2 },
  'muhammad-siddiq-al-minshawi': { points: 12, step: 4 },
  'abdul-basit-abdus-samad': { points: 16, step: 7 },
  'saad-al-ghamdi': { points: 9, step: 4 },
  'yasser-ad-dosari': { points: 14, step: 5 },
};
