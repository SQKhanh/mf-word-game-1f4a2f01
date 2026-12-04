// Application controller, keyboard/mouse bindings, and state transitions for OVERPRINT.

import { createPressAudio } from './audio.js';
import { loadDailyEdition, loadEdition } from './editions.js';
import { evaluatePlacement, flipBrassSlug, scoreProof, WINDOW_COUNT } from './press-rules.js';
import { renderApp } from './renderer.js';
import { buildShotState, commitMoveOnProof, createProofState } from './scenes.js';
import { computeDynamicHint } from './solver.js';

const rootEl = document.getElementById('app');
const audio = createPressAudio();

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed') ?? '1');
const initialSeed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 1;

let state = shotParam
  ? buildShotState(shotParam, initialSeed)
  : {
      edition: loadEdition(initialSeed),
      screen: 'play',
      proofIndex: 0,
      proof: createProofState(loadEdition(initialSeed).proofs[0]),
      completedProofs: [],
      totalScore: 0,
      selectedSlugId: 1,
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

function firstUnusedSlugId(proofState) {
  return proofState.tray.find((s) => !s.used)?.id ?? null;
}

function update() {
  renderApp(rootEl, state, actions);
}

function triggerTransientAnim(field, extraField = null) {
  state[field] = true;
  if (extraField) state[extraField] = true;
  update();
  window.setTimeout(() => {
    state[field] = false;
    if (extraField) state[extraField] = false;
    update();
  }, 240);
}

function resetToEdition(edition) {
  state.edition = edition;
  state.screen = 'play';
  state.proofIndex = 0;
  state.proof = createProofState(edition.proofs[0]);
  state.completedProofs = [];
  state.totalScore = 0;
  state.selectedSlugId = firstUnusedSlugId(state.proof);
  state.windowIndex = 0;
  state.hintStage = 0;
  state.activeHint = null;
  state.statusAlert = null;
  state.proofSolvedSummary = null;
  state.showRules = false;
  state.copiedSheet = false;
  update();
}

const actions = {
  startEditionNumber(editionNum) {
    audio.playSelect();
    resetToEdition(loadEdition(editionNum));
  },

  startDailyEdition() {
    audio.playSelect();
    resetToEdition(loadDailyEdition('2026-12-05'));
  },

  replayEdition() {
    audio.playSelect();
    if (state.edition.mode === 'daily') {
      resetToEdition(loadDailyEdition('2026-12-05'));
    } else {
      resetToEdition(loadEdition(state.edition.number));
    }
  },

  toggleQuickRibbon() {
    audio.playSelect();
    state.showQuickRibbon = !state.showQuickRibbon;
    update();
  },

  selectSlug(slugId) {
    const found = state.proof.tray.find((s) => s.id === slugId && !s.used);
    if (!found) return;
    audio.playSelect();
    state.selectedSlugId = slugId;
    state.statusAlert = null;
    update();
  },

  flipSlugById(slugId) {
    const idx = state.proof.tray.findIndex((s) => s.id === slugId && !s.used);
    if (idx < 0 || state.proof.tray[idx].isPalindromic) return;
    audio.playSlugFlip();
    state.proof.tray[idx] = flipBrassSlug(state.proof.tray[idx]);
    state.selectedSlugId = slugId;
    state.statusAlert = null;
    update();
  },

  setWindow(winIdx) {
    const clamped = Math.max(0, Math.min(WINDOW_COUNT - 1, winIdx));
    if (clamped !== state.windowIndex) {
      audio.playSelect();
      state.windowIndex = clamped;
      state.statusAlert = null;
      update();
    }
  },

  stampSelected() {
    if (state.screen !== 'play' || state.proofSolvedSummary) return;
    const slug = state.proof.tray.find((s) => s.id === state.selectedSlugId && !s.used);
    if (!slug) return;

    const evalRes = evaluatePlacement(state.proof, slug, state.windowIndex);
    if (!evalRes.ok) {
      audio.playRejectRattle();
      state.statusAlert = { tone: 'error', text: evalRes.reason };
      triggerTransientAnim('shakeBed');
      return;
    }

    commitMoveOnProof(state.proof, slug.id, state.windowIndex);
    state.hintStage = 0;
    state.activeHint = null;
    state.statusAlert = null;

    if (evalRes.isTarget) {
      audio.playProofApproved();
      const ps = state.proof;
      const breakdown = scoreProof({
        stampsUsed: ps.history.length,
        par: ps.par,
        flipsUsed: ps.flipsUsed,
        doubleInks: ps.doubleInks,
        streakBonus: ps.streakBonus,
        rareBonus: ps.rareBonus,
        hintsUsed: ps.hintsUsed,
      });
      const summary = {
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
      state.completedProofs[state.proofIndex] = summary;
      state.totalScore += breakdown.total;
      state.proofSolvedSummary = summary;
      update();
      return;
    }

    audio.playStampThump();
    state.selectedSlugId = firstUnusedSlugId(state.proof);
    triggerTransientAnim('thumpBed', 'leverPulled');
  },

  advanceProof() {
    if (!state.proofSolvedSummary) return;
    state.proofSolvedSummary = null;
    if (state.proofIndex + 1 >= state.edition.proofs.length) {
      audio.playEditionFanfare();
      state.screen = 'end';
      update();
      return;
    }
    audio.playSelect();
    state.proofIndex += 1;
    state.proof = createProofState(state.edition.proofs[state.proofIndex]);
    state.selectedSlugId = firstUnusedSlugId(state.proof);
    state.windowIndex = 0;
    state.hintStage = 0;
    state.activeHint = null;
    state.statusAlert = null;
    update();
  },

  undoMove() {
    if (state.screen !== 'play' || state.proofSolvedSummary) return;
    const last = state.proof.history.pop();
    if (!last) return;
    audio.playSelect();
    const snap = last.snapshot;
    state.proof.currentWord = snap.currentWord;
    state.proof.usedWords = snap.usedWords;
    state.proof.tray = snap.tray;
    state.proof.streak = snap.streak;
    state.proof.streakBonus = snap.streakBonus;
    state.proof.doubleInks = snap.doubleInks;
    state.proof.flipsUsed = snap.flipsUsed;
    state.proof.rareBonus = snap.rareBonus;
    state.selectedSlugId = last.slugId;
    state.windowIndex = last.windowIndex;
    state.hintStage = 0;
    state.activeHint = null;
    state.statusAlert = { tone: 'info', text: `Undid stamp "${last.word}".` };
    update();
  },

  resetProof() {
    if (state.screen !== 'play' || state.proofSolvedSummary) return;
    audio.playSelect();
    const currentProofDef = state.edition.proofs[state.proofIndex];
    state.proof = createProofState(currentProofDef);
    state.selectedSlugId = firstUnusedSlugId(state.proof);
    state.windowIndex = 0;
    state.hintStage = 0;
    state.activeHint = null;
    state.statusAlert = { tone: 'info', text: 'Proof bed reset to Start Word.' };
    update();
  },

  requestHint() {
    if (state.screen !== 'play' || state.proofSolvedSummary) return;
    const hint = computeDynamicHint(state.proof);
    state.activeHint = hint;

    if (!hint.solvable) {
      audio.playRejectRattle();
      state.statusAlert = { tone: 'error', text: hint.message };
      update();
      return;
    }

    audio.playSelect();
    if (state.hintStage === 0) {
      state.proof.hintsUsed += 1;
      state.hintStage = 1;
      state.selectedSlugId = hint.move.slugId;
      const slugObj = state.proof.tray.find((s) => s.id === hint.move.slugId);
      const flipNote = hint.move.needFlip ? ` — press [R] to flip to ${hint.move.letters}!` : '';
      state.statusAlert = {
        tone: 'info',
        text: `Hint 1/2: Select slug #${slugObj?.keyHint} [${slugObj?.letters}]${flipNote} Press [H] again for slot.`,
      };
    } else {
      state.hintStage = 2;
      state.selectedSlugId = hint.move.slugId;
      state.windowIndex = hint.move.windowIndex;
      const slotNum = hint.move.windowIndex + 1;
      state.statusAlert = {
        tone: 'info',
        text: `Hint 2/2: Stamp "${hint.move.letters}" at Slots ${slotNum}–${slotNum + 1} → ${hint.move.nextWord}.`,
      };
    }
    update();
  },

  toggleRules() {
    audio.playSelect();
    state.showRules = !state.showRules;
    if (state.showRules && state.screen === 'play' && !state.activeHint) {
      state.activeHint = computeDynamicHint(state.proof);
    }
    update();
  },

  toggleMute() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    update();
  },

  copyProofSheet() {
    const lines = [
      `OVERPRINT · ${state.edition.title}`,
      `Total Score: ${state.totalScore}`,
      ...state.completedProofs.map((p, i) => `#${i + 1}: ${p.chain.join(' -> ')} (${p.stampsUsed}/${p.par}${p.parStar ? ' ★' : ''})`),
    ];
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
    }
    state.copiedSheet = true;
    update();
  },
};

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && state.showRules) {
    actions.toggleRules();
    return;
  }
  if (ev.key === '?' || ev.key === 'F1') {
    ev.preventDefault();
    actions.toggleRules();
    return;
  }
  if (state.showRules) return;

  if (state.screen === 'play' && state.proofSolvedSummary && (ev.key === 'Enter' || ev.key === ' ')) {
    ev.preventDefault();
    actions.advanceProof();
    return;
  }

  if (state.screen !== 'play' || state.proofSolvedSummary) return;

  if (/^[1-7]$/.test(ev.key)) {
    const idx = Number(ev.key) - 1;
    const slug = state.proof.tray[idx];
    if (slug && !slug.used) actions.selectSlug(slug.id);
  } else if (ev.key === 'r' || ev.key === 'R') {
    if (state.selectedSlugId) actions.flipSlugById(state.selectedSlugId);
  } else if (ev.key === 'ArrowLeft') {
    ev.preventDefault();
    actions.setWindow(state.windowIndex - 1);
  } else if (ev.key === 'ArrowRight') {
    ev.preventDefault();
    actions.setWindow(state.windowIndex + 1);
  } else if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    actions.stampSelected();
  } else if (ev.key === 'z' || ev.key === 'Z') {
    actions.undoMove();
  } else if (ev.key === 'h' || ev.key === 'H') {
    actions.requestHint();
  }
});

update();
window.__OVERPRINT_READY__ = true;
