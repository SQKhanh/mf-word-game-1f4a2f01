// Deterministic scene stager (?shot=cover|flip|hint|end&seed=1) & proof state transitions.

import { loadEdition } from './editions.js';
import { countLockedSlots, evaluatePlacement, flipBrassSlug, scoreProof } from './press-rules.js';
import { computeDynamicHint, findPathWithTray } from './solver.js';

/** Build a fresh ProofState from an edition proof definition. */
export function createProofState(proofDef) {
  return {
    id: proofDef.id,
    title: proofDef.title,
    startWord: proofDef.startWord,
    targetWord: proofDef.targetWord,
    par: proofDef.par,
    currentWord: proofDef.startWord,
    usedWords: [proofDef.startWord],
    tray: proofDef.tray.map((s) => ({ ...s })),
    history: [],
    streak: 0,
    streakBonus: 0,
    flipsUsed: 0,
    doubleInks: 0,
    rareBonus: 0,
    hintsUsed: 0,
  };
}

/** Apply one validated move directly onto a ProofState, keeping tray & history consistent. */
export function commitMoveOnProof(proofState, slugId, windowIndex) {
  const idx = proofState.tray.findIndex((s) => s.id === slugId);
  if (idx < 0) return null;
  const slug = proofState.tray[idx];
  const check = evaluatePlacement(proofState, slug, windowIndex);
  if (!check.ok) return null;

  const prevSnapshot = {
    currentWord: proofState.currentWord,
    usedWords: [...proofState.usedWords],
    tray: proofState.tray.map((s) => ({ ...s })),
    streak: proofState.streak,
    streakBonus: proofState.streakBonus,
    doubleInks: proofState.doubleInks,
    flipsUsed: proofState.flipsUsed,
    rareBonus: proofState.rareBonus,
  };

  proofState.tray[idx] = {
    ...slug,
    used: true,
    stampedLetters: slug.letters,
    stampedFlipped: slug.isFlipped,
  };
  proofState.currentWord = check.nextWord;
  proofState.usedWords.push(check.nextWord);
  proofState.streak = check.nextStreak;

  if (check.changedCount === 2) {
    proofState.doubleInks += 1;
    if (check.nextStreak >= 2) {
      proofState.streakBonus += Math.round(30 * (check.streakMult - 1));
    }
  }
  if (slug.isFlipped) proofState.flipsUsed += 1;
  proofState.rareBonus += check.rareBonus;

  proofState.history.push({
    word: check.nextWord,
    slugId: slug.id,
    faceA: slug.faceA,
    faceB: slug.faceB,
    slugLetters: slug.letters,
    flipped: slug.isFlipped,
    windowIndex,
    changedCount: check.changedCount,
    changedIndices: check.changedIndices,
    streakAfter: check.nextStreak,
    rareBonus: check.rareBonus,
    lockedCount: countLockedSlots(check.nextWord, proofState.targetWord),
    snapshot: prevSnapshot,
  });

  return check;
}

function solveProofCleanly(proofDef) {
  const ps = createProofState(proofDef);
  const path = findPathWithTray(ps.startWord, ps.targetWord, ps.tray, ps.tray.length, ps.usedWords);
  if (!path) return null;
  for (const step of path) {
    const slugIdx = ps.tray.findIndex((s) => s.id === step.slugId);
    if (ps.tray[slugIdx].isFlipped !== step.targetFlipped) {
      ps.tray[slugIdx] = flipBrassSlug(ps.tray[slugIdx]);
    }
    commitMoveOnProof(ps, step.slugId, step.windowIndex);
  }
  const breakdown = scoreProof({
    stampsUsed: ps.history.length,
    par: ps.par,
    flipsUsed: ps.flipsUsed,
    doubleInks: ps.doubleInks,
    streakBonus: ps.streakBonus,
    rareBonus: ps.rareBonus,
    hintsUsed: 0,
  });
  return {
    id: ps.id,
    startWord: ps.startWord,
    targetWord: ps.targetWord,
    par: ps.par,
    stampsUsed: ps.history.length,
    flipsUsed: ps.flipsUsed,
    doubleInks: ps.doubleInks,
    rareBonus: ps.rareBonus,
    parStar: breakdown.parStar,
    chain: [ps.startWord, ...ps.history.map((h) => h.word)],
    breakdown,
  };
}

/** Stage ?shot=cover|flip|hint|end cleanly through real game rules. */
export function buildShotState(shotName, seed = 1) {
  const edition = loadEdition(seed);
  const base = {
    edition,
    screen: 'play',
    proofIndex: 0,
    proof: createProofState(edition.proofs[0]),
    completedProofs: [],
    totalScore: 0,
    selectedSlugId: edition.proofs[0].tray[0].id,
    windowIndex: 0,
    hintStage: 0,
    activeHint: null,
    statusAlert: null,
    proofSolvedSummary: null,
    showQuickRibbon: true,
    showRules: false,
    muted: false,
    shakeBed: false,
    thumpBed: false,
    leverPulled: false,
    copiedSheet: false,
  };

  if (shotName === 'flip') {
    const completed = [solveProofCleanly(edition.proofs[0]), solveProofCleanly(edition.proofs[1])];
    const totalScore = completed.reduce((sum, item) => sum + item.breakdown.total, 0);
    const p3 = createProofState(edition.proofs[2]);
    // Step 1: Flip KA -> AK (Face B) and stamp at Slots 4-5 -> BREAK
    p3.tray[0] = flipBrassSlug(p3.tray[0]);
    commitMoveOnProof(p3, p3.tray[0].id, 3);
    // Step 2: Stamp IC (Face A) at Slots 3-4 -> BRICK
    commitMoveOnProof(p3, p3.tray[1].id, 2);
    // Step 3 (Preview): Flip OL -> LO (Face B) and clamp on Slots 2-3 -> BLOCK (x2.0 Double-Ink Combo!)
    p3.tray[2] = flipBrassSlug(p3.tray[2]);
    return {
      ...base,
      proofIndex: 2,
      proof: p3,
      completedProofs: completed,
      totalScore,
      selectedSlugId: p3.tray[2].id,
      windowIndex: 1,
      showQuickRibbon: false,
    };
  }

  if (shotName === 'hint') {
    const completed = [
      solveProofCleanly(edition.proofs[0]),
      solveProofCleanly(edition.proofs[1]),
      solveProofCleanly(edition.proofs[2]),
    ];
    const totalScore = completed.reduce((sum, item) => sum + item.breakdown.total, 0);
    const p4 = createProofState(edition.proofs[3]);
    const hint = computeDynamicHint(p4);
    return {
      ...base,
      proofIndex: 3,
      proof: p4,
      completedProofs: completed,
      totalScore,
      selectedSlugId: hint.move?.slugId ?? p4.tray[0].id,
      windowIndex: hint.move?.windowIndex ?? 0,
      hintStage: 2,
      activeHint: hint,
      showQuickRibbon: false,
      showRules: true,
    };
  }

  if (shotName === 'end') {
    const completedAll = edition.proofs.map((p) => solveProofCleanly(p));
    const totalScore = completedAll.reduce((sum, item) => sum + item.breakdown.total, 0);
    return {
      ...base,
      screen: 'end',
      proofIndex: edition.proofs.length - 1,
      proof: createProofState(edition.proofs[edition.proofs.length - 1]),
      completedProofs: completedAll,
      totalScore,
      showQuickRibbon: false,
    };
  }

  // Default & 'cover': Edition 1 Proof I (STONE -> FLAME) mid-chain with Quick-Rule Ribbon!
  const p1 = createProofState(edition.proofs[0]);
  // Step 1: Flip RA -> AR (Face B) and stamp at Slots 3-4 -> STARE
  p1.tray[0] = flipBrassSlug(p1.tray[0]);
  commitMoveOnProof(p1, p1.tray[0].id, 2);
  // Step 2 (Preview): Select FL (Face A) over Slots 1-2 -> FLARE (4/5 Target Locked, x1.5 Streak!)
  return {
    ...base,
    proofIndex: 0,
    proof: p1,
    selectedSlugId: p1.tray[1].id,
    windowIndex: 0,
    showQuickRibbon: true,
  };
}
