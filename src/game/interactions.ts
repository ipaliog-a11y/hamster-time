export const SLEEP_PETS_TO_WAKE = 3;
export const TOY_TAPS_TO_PLAY = 3;

export type ToyInteractiveRole = 'wheel' | 'ball' | 'seesaw' | 'tunnel' | 'dig_box' | 'chew';

export interface SleepPetOutcome {
  nextCount: number;
  wokeUp: boolean;
  shouldIncreaseHappiness: false;
}

export interface ToyTapOutcome {
  nextCount: number;
  shouldStartPlaying: boolean;
  shouldIncreaseHappiness: false;
}

/**
 * Returns true if the interactiveRole belongs to an interactive toy.
 */
export function isToyRole(role: string | undefined): role is ToyInteractiveRole {
  return (
    role === 'wheel' ||
    role === 'ball' ||
    role === 'seesaw' ||
    role === 'tunnel' ||
    role === 'dig_box' ||
    role === 'chew'
  );
}

/**
 * Handles a pet interaction while the hamster is sleeping.
 * Never increases happiness; wakes the hamster up on the 3rd pet.
 */
export function registerSleepPet(currentCount: number): SleepPetOutcome {
  const next = currentCount + 1;
  if (next >= SLEEP_PETS_TO_WAKE) {
    return {
      nextCount: 0,
      wokeUp: true,
      shouldIncreaseHappiness: false,
    };
  }
  return {
    nextCount: next,
    wokeUp: false,
    shouldIncreaseHappiness: false,
  };
}

/**
 * Handles a tap on an interactive toy.
 * Never increases happiness on its own; on the 3rd tap, signals the hamster to take interest and play.
 */
export function registerToyTap(currentCount: number): ToyTapOutcome {
  const next = currentCount + 1;
  if (next >= TOY_TAPS_TO_PLAY) {
    return {
      nextCount: 0,
      shouldStartPlaying: true,
      shouldIncreaseHappiness: false,
    };
  }
  return {
    nextCount: next,
    shouldStartPlaying: false,
    shouldIncreaseHappiness: false,
  };
}
