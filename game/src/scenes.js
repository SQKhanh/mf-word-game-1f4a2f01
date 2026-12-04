// Deterministic scene staging for screenshots (?shot=start|play|end&seed=1).

import { loadEdition } from './editions.js';
import { applyOverprint, countLockedSlots, evaluatePlacement, flipSlug, scoreProof } from './press-rules.js';
import { findPathWithTray } from './solver.js';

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
    flipsUsed: 0,
    doubleInks: 0,
    hintsUsed: 0,
  };
}

/** Apply one validated move directly onto a ProofState (used by gameplay & scenes). */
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
    doubleInks: proofState.doubleInks,
    flipsUsed: proofState.flipsUsed,
  };

  proofState.tray[idx] = { ...slug, used: true };
  proofState.currentWord = check.nextWord;
  proofState.usedWords.push(check.nextWord);
  if (check.changedCount === 2) proofState.doubleInks += 1;
  if (slug.flipped) proofState.flipsUsed += 1;

  proofState.history.push({
    word: check.nextWord,
    slugId: slug.id,
    slugLetters: slug.letters,
    flipped: slug.flipped,
    windowIndex,
    changedCount: check.changedCount,
    changedIndices: check.changedIndices,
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
    if (step.needFlip) {
      ps.tray[slugIdx] = flipSlug(ps.tray[slugIdx]);
    }
    commitMoveOnProof(ps, step.slugId, step.windowIndex);
  }
  const breakdown = scoreProof({
    stampsUsed: ps.history.length,
    par: ps.par,
    flipsUsed: ps.flipsUsed,
    doubleInks: ps.doubleInks,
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
    parStar: breakdown.parStar,
    chain: [ps.startWord, ...ps.history.map((h) => h.word)],
    breakdown,
  };
}

/** Stage ?shot=start|play|end cleanly through real game rules. */
export function buildShotState(shotName, seed = 1) {
  const edition = loadEdition(seed);
  const base = {
    edition,
    screen: 'start',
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
    showRules: false,
    muted: false,
    shakeBed: false,
    thumpBed: false,
    copiedSheet: false,
  };

  if (shotName !== 'play' && shotName !== 'end') {
    return base;
  }

  if (shotName === 'play') {
    // Complete Proofs 1 & 2, then stage Proof 3 (BREAD -> BLINK) mid-chain with live Double-Ink preview
    const completed = [solveProofCleanly(edition.proofs[0]), solveProofCleanly(edition.proofs[1])];
    const totalScore = completed.reduce((sum, item) => sum + item.breakdown.total, 0);
    const p3 = createProofState(edition.proofs[2]);

    // Step 1: flip KA -> AK and stamp at window 3 -> BREAK
    p3.tray[0] = flipSlug(p3.tray[0]);
    commitMoveOnProof(p3, p3.tray[0].id, 3);
    // Step 2: stamp IC at window 2 -> BRICK
    commitMoveOnProof(p3, p3.tray[1].id, 2);
    // Step 3 (hovered preview): flip OL -> LO and hover over window 1 -> BLOCK (+30 Double-Ink, +2 locks!)
    p3.tray[2] = flipSlug(p3.tray[2]);

    return {
      ...base,
      screen: 'play',
      proofIndex: 2,
      proof: p3,
      completedProofs: completed,
      totalScore,
      selectedSlugId: p3.tray[2].id,
      windowIndex: 1,
    };
  }

  // 'end': solve all 5 proofs cleanly via real game rules
  const completedAll = edition.proofs.map((p) => solveProofCleanly(p));
  const totalScore = completedAll.reduce((sum, item) => sum + item.breakdown.total, 0);
  return {
    ...base,
    screen: 'end',
    proofIndex: edition.proofs.length - 1,
    proof: createProofState(edition.proofs[edition.proofs.length - 1]),
    completedProofs: completedAll,
    totalScore,
  };
}
