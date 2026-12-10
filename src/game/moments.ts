export type HamsterMomentId =
  | 'liquid_pancake'
  | 'meerkat_watch'
  | 'sand_bath_roll'
  | 'periscope_burrow'
  | 'full_cheeks'
  | 'vinyl_groove'
  | 'tunnel_peek'
  | 'face_wash'
  | 'big_stretch'
  | 'hand_fed_bliss'
  | 'midnight_marathon'
  | 'scent_hunter';

export interface HamsterMomentSpec {
  id: HamsterMomentId;
  title: string;
  hint: string;
  rewardCoins: number;
  emoji: string;
}

export interface HamsterMomentSnapshot {
  pose: string;
  aiState: string;
  isNight: boolean;
  cheekPuff: number;
  pancakeAmount: number;
  isHugFeeding: boolean;
  vinylPlaying: boolean;
}

export interface UnlockMomentsResult {
  nextUnlocked: string[];
  newlyUnlocked: HamsterMomentSpec[];
  coinsEarned: number;
}

export const HAMSTER_MOMENTS: readonly HamsterMomentSpec[] = [
  {
    id: 'liquid_pancake',
    title: 'Liquid Pancake',
    hint: 'Catch them melted flat in a floor lounge or extra-squishy Hug Mode cuddle.',
    rewardCoins: 15,
    emoji: '🥞',
  },
  {
    id: 'meerkat_watch',
    title: 'Meerkat Watch',
    hint: 'Snap a photo while they stand tall on hind legs scanning the room.',
    rewardCoins: 15,
    emoji: '👀',
  },
  {
    id: 'sand_bath_roll',
    title: 'Spa Day Roll',
    hint: 'Photograph a fluffy wiggle roll inside the Ceramic Sand Bath.',
    rewardCoins: 20,
    emoji: '🏖️',
  },
  {
    id: 'periscope_burrow',
    title: 'Periscope Burrow',
    hint: 'Catch them digging or peeking out of the Deep Bedding Dig Box.',
    rewardCoins: 20,
    emoji: '🕳️',
  },
  {
    id: 'full_cheeks',
    title: 'Grocery Bag Cheeks',
    hint: 'Capture puffed-up cheeks while hoarding treats or foraging.',
    rewardCoins: 15,
    emoji: '🥜',
  },
  {
    id: 'vinyl_groove',
    title: 'Lo-Fi Groove',
    hint: 'Spin the Vinyl Hi-Fi console and snap them bobbing to the beat.',
    rewardCoins: 20,
    emoji: '🎵',
  },
  {
    id: 'tunnel_peek',
    title: 'Tunnel Peekaboo',
    hint: 'Catch them peeking playfully out of the Cork Tunnel.',
    rewardCoins: 15,
    emoji: '🪵',
  },
  {
    id: 'face_wash',
    title: 'Red Carpet Groom',
    hint: 'Photograph a tidy double-paw face-wash grooming session.',
    rewardCoins: 15,
    emoji: '✨',
  },
  {
    id: 'big_stretch',
    title: 'Biiig Stretch',
    hint: 'Snap the cozy post-nap stretch and yawn right after waking up.',
    rewardCoins: 20,
    emoji: '🌅',
  },
  {
    id: 'hand_fed_bliss',
    title: 'Hand-Fed Bliss',
    hint: 'Offer a treat by hand in Hug Mode and capture the nibble.',
    rewardCoins: 15,
    emoji: '🍓',
  },
  {
    id: 'midnight_marathon',
    title: 'Midnight Marathon',
    hint: 'Catch a late-night sprint on the Cedar Exercise Wheel after dark.',
    rewardCoins: 25,
    emoji: '🌙',
  },
  {
    id: 'scent_hunter',
    title: 'Master Forager',
    hint: 'Use Scatter feed and snap them sniffing out hidden morsels.',
    rewardCoins: 15,
    emoji: '🌿',
  },
] as const;

export const HAMSTER_MOMENTS_BY_ID: Record<string, HamsterMomentSpec> = Object.fromEntries(
  HAMSTER_MOMENTS.map((m) => [m.id, m])
);

export function isValidMomentId(id: string): id is HamsterMomentId {
  return Object.prototype.hasOwnProperty.call(HAMSTER_MOMENTS_BY_ID, id);
}

/**
 * Safely filters and deduplicates a persisted list of unlocked moment IDs.
 */
export function sanitizeUnlockedMoments(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && isValidMomentId(item) && !seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

/**
 * Maps a live hamster pose/state snapshot to all matching Hamster Moment IDs.
 */
export function detectActiveMoments(snapshot: HamsterMomentSnapshot): HamsterMomentId[] {
  const matched: HamsterMomentId[] = [];

  if (
    snapshot.pose === 'pancake' ||
    snapshot.aiState === 'pancake_lounge' ||
    (snapshot.pose === 'hug' && snapshot.pancakeAmount >= 0.48)
  ) {
    matched.push('liquid_pancake');
  }

  if (snapshot.pose === 'meerkat' || snapshot.aiState === 'meerkat') {
    matched.push('meerkat_watch');
  }

  if (snapshot.pose === 'sand_roll' || snapshot.aiState === 'sand_bathing') {
    matched.push('sand_bath_roll');
  }

  if (snapshot.pose === 'dig' || snapshot.aiState === 'digging') {
    matched.push('periscope_burrow');
  }

  if (
    snapshot.cheekPuff >= 0.35 ||
    snapshot.aiState === 'carry_to_house' ||
    snapshot.aiState === 'unloading_stash'
  ) {
    matched.push('full_cheeks');
  }

  if (
    snapshot.vinylPlaying &&
    (snapshot.pose === 'groove' || snapshot.aiState === 'grooving')
  ) {
    matched.push('vinyl_groove');
  }

  if (snapshot.aiState === 'playing_tunnel') {
    matched.push('tunnel_peek');
  }

  if (snapshot.pose === 'groom' || snapshot.aiState === 'grooming') {
    matched.push('face_wash');
  }

  if (snapshot.pose === 'stretch_yawn' || snapshot.aiState === 'stretching') {
    matched.push('big_stretch');
  }

  if (snapshot.isHugFeeding) {
    matched.push('hand_fed_bliss');
  }

  if (
    snapshot.isNight &&
    (snapshot.pose === 'wheel_run' ||
      snapshot.aiState === 'auto_wheel' ||
      snapshot.aiState === 'wheel_game')
  ) {
    matched.push('midnight_marathon');
  }

  if (snapshot.aiState === 'scent_hunting') {
    matched.push('scent_hunter');
  }

  return matched;
}

/**
 * Deduplicates newly discovered moments against `currentUnlocked` and computes coin payout.
 * Awards 0 coins when `autoCare` is enabled, matching existing game economy rules.
 */
export function unlockMoments(
  currentUnlocked: readonly string[],
  candidateIds: readonly string[],
  autoCare: boolean
): UnlockMomentsResult {
  const existing = sanitizeUnlockedMoments(currentUnlocked);
  const seen = new Set<string>(existing);
  const newlyUnlocked: HamsterMomentSpec[] = [];

  for (const id of candidateIds) {
    if (isValidMomentId(id) && !seen.has(id)) {
      seen.add(id);
      newlyUnlocked.push(HAMSTER_MOMENTS_BY_ID[id]);
    }
  }

  const nextUnlocked =
    newlyUnlocked.length > 0
      ? [...existing, ...newlyUnlocked.map((m) => m.id)]
      : existing;

  const coinsEarned = autoCare
    ? 0
    : newlyUnlocked.reduce((sum, m) => sum + m.rewardCoins, 0);

  return {
    nextUnlocked,
    newlyUnlocked,
    coinsEarned,
  };
}
