// Pure game rules, word overprint transforms, validation feedback, and scoring for OVERPRINT.

import { isValidWord } from './lexicon.js';

export const WORD_LENGTH = 5;
export const WINDOW_COUNT = 4;
export const WINDOWS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
];

/** Return a flipped copy of a 2-letter slug (AB -> BA). */
export function flipSlug(slug) {
  const letters = slug.letters[1] + slug.letters[0];
  return {
    ...slug,
    letters,
    flipped: slug.letters[0] === slug.letters[1] ? slug.flipped : !slug.flipped,
  };
}

/** Apply a 2-letter stamp over windowIndex (0..3) of a 5-letter word. */
export function applyOverprint(word, slugLetters, windowIndex) {
  const chars = word.split('');
  const changedIndices = [];
  for (let offset = 0; offset < 2; offset++) {
    const pos = windowIndex + offset;
    if (chars[pos] !== slugLetters[offset]) {
      changedIndices.push(pos);
      chars[pos] = slugLetters[offset];
    }
  }
  return {
    nextWord: chars.join(''),
    changedCount: changedIndices.length,
    changedIndices,
  };
}

/** Count how many slots already match the target word. */
export function countLockedSlots(word, targetWord) {
  let count = 0;
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (word[i] === targetWord[i]) count++;
  }
  return count;
}

/** Evaluate stamping `slug` onto `windowIndex` in the current proof state. */
export function evaluatePlacement(proofState, slug, windowIndex) {
  if (!slug || slug.used) {
    return {
      ok: false,
      code: 'NO_SLUG',
      reason: 'Pick an unused brass slug from the tray (keys 1-7).',
      nextWord: proofState.currentWord,
      changedCount: 0,
      changedIndices: [],
      lockedCount: countLockedSlots(proofState.currentWord, proofState.targetWord),
      newlyLocked: 0,
      isTarget: false,
    };
  }

  const { nextWord, changedCount, changedIndices } = applyOverprint(
    proofState.currentWord,
    slug.letters,
    windowIndex,
  );
  const currentLocks = countLockedSlots(proofState.currentWord, proofState.targetWord);
  const nextLocks = countLockedSlots(nextWord, proofState.targetWord);
  const newlyLocked = nextLocks - currentLocks;
  const isTarget = nextWord === proofState.targetWord;

  if (changedCount === 0) {
    return {
      ok: false,
      code: 'NO_CHANGE',
      reason: `Both letters already match "${nextWord.slice(windowIndex, windowIndex + 2)}" — slide window or press [R] to flip.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked: 0,
      isTarget: false,
    };
  }

  if (proofState.usedWords.includes(nextWord)) {
    return {
      ok: false,
      code: 'REPEATED_WORD',
      reason: `"${nextWord}" is already printed on this proof sheet.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked,
      isTarget: false,
    };
  }

  if (!isValidWord(nextWord)) {
    return {
      ok: false,
      code: 'UNKNOWN_WORD',
      reason: `"${nextWord}" is not in the press lexicon — try flipping [R] or another slot.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked,
      isTarget: false,
    };
  }

  let reason = `Valid word "${nextWord}"`;
  if (isTarget) {
    reason = `Target matched: "${nextWord}" completes this proof!`;
  } else if (changedCount === 2 && newlyLocked > 0) {
    reason = `Valid "${nextWord}" · Double-Ink (+30) · +${newlyLocked} target lock`;
  } else if (changedCount === 2) {
    reason = `Valid "${nextWord}" · Double-Ink swap (+30)`;
  } else if (newlyLocked > 0) {
    reason = `Valid "${nextWord}" · +${newlyLocked} target letter locked`;
  }

  return {
    ok: true,
    code: isTarget ? 'TARGET' : 'VALID',
    reason,
    nextWord,
    changedCount,
    changedIndices,
    lockedCount: nextLocks,
    newlyLocked,
    isTarget,
  };
}

/** Calculate proof score breakdown upon reaching the target word. */
export function scoreProof({ stampsUsed, par, flipsUsed, doubleInks, hintsUsed }) {
  const base = 150;
  const parStar = stampsUsed <= par;
  const parBonus = parStar ? 100 : Math.max(0, 60 - (stampsUsed - par) * 25);
  const doubleInkBonus = doubleInks * 30;
  const flipBonus = flipsUsed > 0 ? 25 : 0;
  const hintPenalty = hintsUsed * 35;
  const total = Math.max(50, base + parBonus + doubleInkBonus + flipBonus - hintPenalty);
  return {
    base,
    parBonus,
    doubleInkBonus,
    flipBonus,
    hintPenalty,
    parStar,
    total,
  };
}

/** Determine printer rank seal at the end of a 5-proof edition. */
export function rankForEdition(totalScore, parStars, totalProofs) {
  if (parStars === totalProofs && totalScore >= 1350) {
    return { title: 'MASTER TYPESETTER', grade: 'S', note: 'Every proof printed at Par with brass finesse.' };
  }
  if (parStars >= 3 || totalScore >= 1150) {
    return { title: 'SENIOR COMPOSITOR', grade: 'A', note: 'Sharp overprints and steady ink control.' };
  }
  if (totalScore >= 850) {
    return { title: 'JOURNEYMAN PRINTER', grade: 'B', note: 'Clean full edition off the press bed.' };
  }
  return { title: 'PRESS APPRENTICE', grade: 'C', note: 'Edition printed — replay for Par stars!' };
}
