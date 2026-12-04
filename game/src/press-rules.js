// Immutable dual-face brass slug rules, streak combos, rare-type bonuses, and scoring.

import { isValidWord, RARE_LETTERS } from './lexicon.js';

export const WORD_LENGTH = 5;
export const WINDOW_COUNT = 4;
export const WINDOWS = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
];

/** Create an immutable-face brass slug for a proof tray. */
export function createBrassSlug(id, faceA, index) {
  const cleanA = String(faceA).toUpperCase();
  const faceB = cleanA[1] + cleanA[0];
  return {
    id,
    faceA: cleanA,
    faceB,
    isPalindromic: cleanA[0] === cleanA[1],
    isFlipped: false,
    letters: cleanA,
    used: false,
    stampedLetters: null,
    stampedFlipped: false,
    keyHint: String(index + 1),
  };
}

/** Toggle a brass slug between Face A and Face B (preserving faceA/faceB). */
export function flipBrassSlug(slug) {
  if (slug.isPalindromic) return { ...slug };
  const nextFlipped = !slug.isFlipped;
  return {
    ...slug,
    isFlipped: nextFlipped,
    letters: nextFlipped ? slug.faceB : slug.faceA,
  };
}

/** Alias kept for clean module compatibility. */
export const flipSlug = flipBrassSlug;

/** Return streak multiplier from consecutive Double-Ink count. */
export function multiplierForStreak(streak) {
  if (streak >= 2) return 2.0;
  if (streak === 1) return 1.5;
  return 1.0;
}

/** Stamp `slugLetters` over `windowIndex` (0..3) of a 5-letter word. */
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
      reason: 'Select an unused brass slug from the type case (keys 1-7).',
      nextWord: proofState.currentWord,
      changedCount: 0,
      changedIndices: [],
      lockedCount: countLockedSlots(proofState.currentWord, proofState.targetWord),
      newlyLocked: 0,
      nextStreak: proofState.streak ?? 0,
      streakMult: multiplierForStreak(proofState.streak ?? 0),
      rareBonus: 0,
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
  const curStreak = proofState.streak ?? 0;
  const nextStreak = changedCount === 2 ? curStreak + 1 : 0;
  const streakMult = multiplierForStreak(nextStreak);

  let newRareCount = 0;
  for (const pos of changedIndices) {
    if (RARE_LETTERS.has(nextWord[pos])) newRareCount++;
  }
  const rareBonus = newRareCount * 20;

  if (changedCount === 0) {
    return {
      ok: false,
      code: 'NO_CHANGE',
      reason: `Slots already read "${nextWord.slice(windowIndex, windowIndex + 2)}" — slide window or press [R] to flip.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked: 0,
      nextStreak: curStreak,
      streakMult: multiplierForStreak(curStreak),
      rareBonus: 0,
      isTarget: false,
    };
  }

  if (proofState.usedWords.includes(nextWord)) {
    return {
      ok: false,
      code: 'REPEATED_WORD',
      reason: `"${nextWord}" was already printed on this proof strip.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked,
      nextStreak: curStreak,
      streakMult: multiplierForStreak(curStreak),
      rareBonus: 0,
      isTarget: false,
    };
  }

  if (!isValidWord(nextWord)) {
    return {
      ok: false,
      code: 'UNKNOWN_WORD',
      reason: `"${nextWord}" is not in the 3,600+ word press lexicon — try flipping [R] or sliding.`,
      nextWord,
      changedCount,
      changedIndices,
      lockedCount: nextLocks,
      newlyLocked,
      nextStreak: curStreak,
      streakMult: multiplierForStreak(curStreak),
      rareBonus: 0,
      isTarget: false,
    };
  }

  const tags = [];
  if (changedCount === 2) {
    const doublePts = Math.round(30 * streakMult);
    tags.push(nextStreak >= 2 ? `Double-Ink ×${streakMult.toFixed(1)} (+${doublePts})` : `Double-Ink (+${doublePts})`);
  }
  if (rareBonus > 0) tags.push(`Rare Ink (+${rareBonus})`);
  if (newlyLocked > 0) tags.push(`+${newlyLocked} target lock`);

  const faceLabel = slug.isFlipped ? `Face B ⇄` : `Face A`;
  const reason = isTarget
    ? `Target matched: "${nextWord}" via ${slug.letters} (${faceLabel}) completes proof!`
    : tags.length > 0
      ? `Valid "${nextWord}" · ${tags.join(' · ')}`
      : `Valid "${nextWord}" via ${slug.letters} (${faceLabel})`;

  return {
    ok: true,
    code: isTarget ? 'TARGET' : 'VALID',
    reason,
    nextWord,
    changedCount,
    changedIndices,
    lockedCount: nextLocks,
    newlyLocked,
    nextStreak,
    streakMult,
    rareBonus,
    isTarget,
  };
}

/** Calculate proof score breakdown upon reaching the target word. */
export function scoreProof({ stampsUsed, par, flipsUsed, doubleInks, streakBonus = 0, rareBonus = 0, hintsUsed = 0 }) {
  const base = 150;
  const parStar = stampsUsed <= par;
  const parBonus = parStar ? 100 : Math.max(0, 60 - (stampsUsed - par) * 25);
  const doubleInkBonus = doubleInks * 30 + streakBonus;
  const flipBonus = flipsUsed > 0 ? 25 : 0;
  const hintPenalty = hintsUsed * 35;
  const total = Math.max(50, base + parBonus + doubleInkBonus + flipBonus + rareBonus - hintPenalty);
  return {
    base,
    parBonus,
    doubleInkBonus,
    flipBonus,
    rareBonus,
    hintPenalty,
    parStar,
    total,
  };
}

/** Determine printer rank seal at the end of a 5-proof edition. */
export function rankForEdition(totalScore, parStars, totalProofs) {
  if (parStars === totalProofs && totalScore >= 1450) {
    return { title: 'MASTER TYPESETTER', grade: 'S', note: 'Every proof printed at Par with double-ink brass mastery.' };
  }
  if (parStars >= 3 || totalScore >= 1200) {
    return { title: 'SENIOR COMPOSITOR', grade: 'A', note: 'Sharp overprints and steady mechanical ink control.' };
  }
  if (totalScore >= 900) {
    return { title: 'JOURNEYMAN PRINTER', grade: 'B', note: 'Clean full edition pulled off the press bed.' };
  }
  return { title: 'PRESS APPRENTICE', grade: 'C', note: 'Edition printed — replay to capture every Par star!' };
}
