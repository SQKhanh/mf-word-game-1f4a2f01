// Tactile 3D letterpress DOM + SVG renderer for OVERPRINT.
// Zero external assets; structured for crisp legibility at 1280x800 and contact-sheet sizes.

import { evaluatePlacement, multiplierForStreak, rankForEdition, WINDOW_COUNT } from './press-rules.js';
import { createImpressionLeverSvg, createPressArchSvg, createWaxSealSvg } from './press-svg.js';
import { RARE_LETTERS } from './lexicon.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderMasthead(state, actions) {
  const bar = el('header', 'masthead');

  const brand = el('div', 'brand-lockup');
  const mark = el('span', 'brand-mark', 'OP');
  const titleWrap = el('div', 'brand-titles');
  const modeTag = state.edition.mode === 'daily'
    ? state.edition.title
    : `Edition #${state.edition.number} · ${state.edition.title}`;
  titleWrap.append(
    el('h1', 'brand-name', 'OVERPRINT'),
    el('span', 'brand-tag', modeTag),
  );
  brand.append(mark, titleWrap);

  // Edition & Daily Mode Switcher + 5-Proof Pip Bar
  const centerGroup = el('div', 'masthead-center');
  const modePills = el('div', 'mode-pills');
  const modes = [
    { key: 'ed1', label: 'Ed. 1', active: state.edition.mode === 'edition' && state.edition.number === 1, fn: () => actions.startEditionNumber(1) },
    { key: 'ed2', label: 'Ed. 2', active: state.edition.mode === 'edition' && state.edition.number === 2, fn: () => actions.startEditionNumber(2) },
    { key: 'ed3', label: 'Ed. 3', active: state.edition.mode === 'edition' && state.edition.number === 3, fn: () => actions.startEditionNumber(3) },
    { key: 'daily', label: 'Daily Press', active: state.edition.mode === 'daily', fn: actions.startDailyEdition },
  ];
  for (const m of modes) {
    const btn = el('button', `mode-pill${m.active ? ' mode-pill-active' : ''}`, m.label);
    btn.type = 'button';
    btn.id = `btn-mode-${m.key}`;
    btn.addEventListener('click', m.fn);
    modePills.append(btn);
  }

  const pips = el('div', 'proof-pips');
  for (let i = 0; i < state.edition.proofs.length; i++) {
    const completed = state.completedProofs[i];
    const isCurrent = state.screen === 'play' && i === state.proofIndex;
    const pip = el('span', 'proof-pip');
    if (completed) {
      pip.classList.add(completed.parStar ? 'pip-star' : 'pip-done');
      pip.textContent = completed.parStar ? '★' : String(i + 1);
    } else if (isCurrent) {
      pip.classList.add('pip-active');
      pip.textContent = String(i + 1);
    } else {
      pip.textContent = String(i + 1);
    }
    pips.append(pip);
  }
  centerGroup.append(modePills, pips);

  const hud = el('div', 'hud-pills');
  const scorePill = el('div', 'hud-pill');
  scorePill.append(el('span', 'hud-key', 'SCORE'), el('strong', 'hud-val', String(state.totalScore)));

  const starPill = el('div', 'hud-pill');
  const stars = state.completedProofs.filter((p) => p?.parStar).length;
  starPill.append(el('span', 'hud-key', 'PAR ★'), el('strong', 'hud-val', `${stars}/${state.edition.proofs.length}`));

  const helpBtn = el('button', 'icon-btn icon-btn-accent', '? Rules & Solver');
  helpBtn.type = 'button';
  helpBtn.id = 'btn-rules';
  helpBtn.addEventListener('click', actions.toggleRules);

  const muteBtn = el('button', 'icon-btn', state.muted ? 'Muted' : 'Sound');
  muteBtn.type = 'button';
  muteBtn.addEventListener('click', actions.toggleMute);

  hud.append(scorePill, starPill, helpBtn, muteBtn);
  bar.append(brand, centerGroup, hud);
  return bar;
}

function renderQuickRuleRibbon(actions) {
  const ribbon = el('div', 'quick-ribbon');

  const textCol = el('div', 'ribbon-copy');
  textCol.append(
    el('span', 'ribbon-kicker', 'HOW OVERPRINT WORKS'),
    el('span', 'ribbon-desc', 'Pick a brass slug [1–7], press R / ⇄ to flip Face A ⇄ Face B, slide Slots 1–4, and stamp valid 5-letter words to match Target.'),
  );

  // 100% mathematically accurate visual example: STONE (O,N at 3-4) + A|R (Face B of R|A) -> STARE
  const ex = el('div', 'ribbon-example');
  const wBefore = el('div', 'mini-word');
  'STONE'.split('').forEach((ch, idx) => {
    wBefore.append(el('span', idx === 2 || idx === 3 ? 'mini-tile mini-hot' : 'mini-tile', ch));
  });

  const slugBadge = el('div', 'mini-slug-badge');
  slugBadge.append(
    el('span', 'mini-slug-face', 'R|A ⇄ A|R'),
    el('span', 'mini-slug-slot', 'Slots 3–4'),
  );

  const wAfter = el('div', 'mini-word');
  'STARE'.split('').forEach((ch, idx) => {
    wAfter.append(el('span', idx === 2 || idx === 3 ? 'mini-tile mini-inked' : 'mini-tile', ch));
  });

  ex.append(wBefore, el('span', 'mini-op', '+'), slugBadge, el('span', 'mini-op', '→'), wAfter);

  const hideBtn = el('button', 'ribbon-close', '×');
  hideBtn.type = 'button';
  hideBtn.title = 'Hide Quick Guide';
  hideBtn.addEventListener('click', actions.toggleQuickRibbon);

  ribbon.append(textCol, ex, hideBtn);
  return ribbon;
}

function renderProofStrip(proofState) {
  const panel = el('aside', 'panel strip-panel');
  const head = el('div', 'panel-head');
  head.append(
    el('span', '', 'PROOF STRIP'),
    el('span', 'par-pill', `PAR ${proofState.par}`),
  );
  panel.append(head);

  const titleRow = el('div', 'strip-title-row');
  titleRow.append(el('div', 'proof-meta-title', proofState.title));
  const mult = multiplierForStreak(proofState.streak);
  const streakBadge = el('span', proofState.streak >= 1 ? 'streak-pill streak-hot' : 'streak-pill',
    proofState.streak >= 1 ? `STREAK ×${mult.toFixed(1)}` : 'STREAK ×1.0');
  titleRow.append(streakBadge);
  panel.append(titleRow);

  const list = el('div', 'strip-list');

  const startRow = el('div', 'strip-row strip-origin');
  startRow.append(
    el('span', 'strip-idx', '0'),
    el('span', 'strip-word', proofState.startWord),
    el('span', 'strip-tag tag-origin', 'START'),
  );
  list.append(startRow);

  proofState.history.forEach((step, idx) => {
    const row = el('div', 'strip-row');
    if (step.word === proofState.targetWord) row.classList.add('strip-target');

    const wordEl = el('div', 'strip-word-cells');
    step.word.split('').forEach((ch, pos) => {
      const c = el('span', 'strip-char', ch);
      if (step.changedIndices.includes(pos)) c.classList.add('strip-char-ink');
      wordEl.append(c);
    });

    const faceNote = step.flipped ? `${step.slugLetters} (B⇄)` : `${step.slugLetters} (A)`;
    const tag = el('span', step.changedCount === 2 ? 'strip-tag tag-double' : 'strip-tag', faceNote);

    row.append(el('span', 'strip-idx', String(idx + 1)), wordEl, tag);
    list.append(row);
  });

  panel.append(list);

  const stats = el('div', 'strip-footer');
  const stampsLeft = proofState.tray.filter((s) => !s.used).length;
  stats.append(
    el('div', 'strip-stat', `Stamps: ${proofState.history.length} / Par ${proofState.par}`),
    el('div', 'strip-stat', `Flips: ${proofState.flipsUsed} · Left: ${stampsLeft}`),
  );
  panel.append(stats);
  return panel;
}

function renderPressBed(state, actions) {
  const proofState = state.proof;
  const stage = el('section', 'panel press-panel');

  const selectedSlug = proofState.tray.find((s) => s.id === state.selectedSlugId && !s.used) ?? null;
  const evalRes = selectedSlug ? evaluatePlacement(proofState, selectedSlug, state.windowIndex) : null;

  // 1. Target Proof Rail
  const targetBand = el('div', 'target-rail');
  const railLabel = el('div', 'rail-label');
  const lockedSoFar = proofState.targetWord.split('').filter((ch, i) => proofState.currentWord[i] === ch).length;
  railLabel.append(
    el('span', 'rail-title', 'TARGET PROOF'),
    el('span', 'rail-sub', `${lockedSoFar}/5 letters locked · Match all 5 to approve`),
  );
  const targetTiles = el('div', 'target-tiles');
  proofState.targetWord.split('').forEach((ch, idx) => {
    const locked = proofState.currentWord[idx] === ch;
    const tile = el('div', locked ? 'target-tile target-locked' : 'target-tile', ch);
    targetTiles.append(tile);
  });
  targetBand.append(railLabel, targetTiles);
  stage.append(targetBand);

  // 2. Mechanical Press Machine (Platen + SVG Arch + Tiles + Impression Lever)
  const machineRow = el('div', 'machine-row');
  const bedWrap = el('div', 'press-bed-wrap');
  bedWrap.append(createPressArchSvg(state.windowIndex, Boolean(evalRes?.ok)));

  const winTabs = el('div', 'window-tabs');
  for (let w = 0; w < WINDOW_COUNT; w++) {
    const isActive = state.windowIndex === w;
    const isHintedWin = state.hintStage >= 2 && state.activeHint?.solvable && state.activeHint.move.windowIndex === w;
    const tab = el('button', `win-tab${isActive ? ' win-tab-active' : ''}${isHintedWin ? ' win-tab-hint' : ''}`, `Slots ${w + 1}–${w + 2}`);
    tab.type = 'button';
    tab.addEventListener('click', () => actions.setWindow(w));
    winTabs.append(tab);
  }
  bedWrap.append(winTabs);

  const carriageRow = el('div', 'carriage-row');
  for (let i = 0; i < 5; i++) {
    if (i === state.windowIndex) {
      const carriage = el('div', 'carriage-clamp');
      if (selectedSlug) {
        carriage.classList.add(evalRes?.ok ? 'carriage-valid' : 'carriage-warn');
        const faceBadge = selectedSlug.isFlipped ? 'FACE B ⇄' : 'FACE A';
        carriage.append(el('span', 'carriage-letters', `${selectedSlug.letters[0]} | ${selectedSlug.letters[1]} · ${faceBadge}`));
        const stampMiniBtn = el('button', 'carriage-stamp-btn', 'STAMP');
        stampMiniBtn.type = 'button';
        stampMiniBtn.addEventListener('click', actions.stampSelected);
        carriage.append(stampMiniBtn);
      } else {
        carriage.append(el('span', 'carriage-empty', 'SELECT SLUG'));
      }
      carriageRow.append(carriage);
    } else if (i === state.windowIndex + 1) {
      continue;
    } else {
      carriageRow.append(el('div', 'carriage-spacer'));
    }
  }
  bedWrap.append(carriageRow);

  const bedTiles = el('div', `bed-tiles${state.shakeBed ? ' anim-shake' : ''}${state.thumpBed ? ' anim-thump' : ''}`);
  for (let i = 0; i < 5; i++) {
    const inWin = i === state.windowIndex || i === state.windowIndex + 1;
    const currentChar = proofState.currentWord[i];
    const previewChar = selectedSlug ? selectedSlug.letters[i - state.windowIndex] : currentChar;
    const targetChar = proofState.targetWord[i];
    const displayChar = inWin && selectedSlug ? previewChar : currentChar;
    const isLocked = displayChar === targetChar;
    const isChanging = inWin && selectedSlug && previewChar !== currentChar;

    const tile = el('button', 'bed-tile');
    tile.type = 'button';
    if (inWin) tile.classList.add('bed-tile-window');
    if (isLocked) tile.classList.add('bed-tile-locked');
    if (isChanging) tile.classList.add(evalRes?.ok ? 'bed-tile-valid' : 'bed-tile-bad');

    tile.append(
      el('span', 'bed-idx', String(i + 1)),
      el('span', 'bed-letter', displayChar),
    );
    if (isChanging) {
      tile.append(el('span', 'bed-prev', `was ${currentChar}`));
    } else if (isLocked) {
      tile.append(el('span', 'bed-lock-dot', '✓'));
    }
    if (RARE_LETTERS.has(displayChar)) {
      tile.append(el('span', 'bed-rare-pip', '★'));
    }

    tile.addEventListener('click', () => {
      const nextWin = Math.min(WINDOW_COUNT - 1, i === 4 ? 3 : i);
      actions.setWindow(nextWin);
    });
    bedTiles.append(tile);
  }
  bedWrap.append(bedTiles);

  // Pivoted SVG Impression Lever mounted beside platen
  const leverBtn = el('button', `lever-dock${evalRes?.ok ? ' lever-ready' : ''}`);
  leverBtn.type = 'button';
  leverBtn.id = 'btn-lever-stamp';
  leverBtn.disabled = !evalRes?.ok;
  leverBtn.title = 'Pull Impression Lever to Stamp [Enter]';
  leverBtn.addEventListener('click', actions.stampSelected);
  leverBtn.append(
    createImpressionLeverSvg(state.leverPulled, Boolean(evalRes?.ok)),
    el('span', 'lever-caption', evalRes?.ok ? 'PULL' : 'LOCKED'),
  );

  machineRow.append(bedWrap, leverBtn);
  stage.append(machineRow);

  // 3. Live Proof Reader Feedback Banner
  const feedback = el('div', 'feedback-banner');
  if (state.statusAlert) {
    feedback.classList.add(state.statusAlert.tone === 'error' ? 'fb-bad' : 'fb-info');
    feedback.append(
      el('span', 'fb-badge', state.statusAlert.tone === 'error' ? 'CHECK' : 'HINT'),
      el('span', 'fb-text', state.statusAlert.text),
    );
  } else if (selectedSlug && evalRes) {
    feedback.classList.add(evalRes.ok ? 'fb-good' : 'fb-warn');
    feedback.append(
      el('span', 'fb-badge', evalRes.ok ? (evalRes.nextStreak >= 2 ? `COMBO ×${evalRes.streakMult.toFixed(1)}` : 'READY') : 'PREVIEW'),
      el('span', 'fb-text', evalRes.reason),
    );
  } else {
    feedback.classList.add('fb-info');
    feedback.append(
      el('span', 'fb-badge', 'PRESS'),
      el('span', 'fb-text', 'Select a brass slug below [1–7], flip with [R], slide [←/→], and pull lever [Enter].'),
    );
  }
  stage.append(feedback);

  // 4. Compartmentalized Walnut Type Case (Immutable Dual-Face Display)
  const trayWrap = el('div', 'tray-section');
  const trayHead = el('div', 'tray-head');
  trayHead.append(
    el('span', 'tray-title', 'WALNUT TYPE CASE · REVERSIBLE BRASS SLUGS'),
    el('span', 'tray-tip', 'Every slug shows Face A & Face B · Click ⇄ or press R to flip'),
  );
  const trayGrid = el('div', 'slug-tray');

  proofState.tray.forEach((slug) => {
    const isSelected = state.selectedSlugId === slug.id && !slug.used;
    const isHintedSlug = state.hintStage >= 1 && state.activeHint?.solvable && state.activeHint.move.slugId === slug.id;
    const card = el('div', 'slug-card');
    if (slug.used) card.classList.add('slug-used');
    if (isSelected) card.classList.add('slug-selected');
    if (isHintedSlug) card.classList.add('slug-hinted');
    if (slug.isFlipped && !slug.used) card.classList.add('slug-flipped-card');

    const pickBtn = el('button', 'slug-pick-btn');
    pickBtn.type = 'button';
    pickBtn.disabled = slug.used;
    pickBtn.addEventListener('click', () => actions.selectSlug(slug.id));
    pickBtn.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (!slug.used) actions.flipSlugById(slug.id);
    });

    if (slug.used) {
      const originLabel = slug.stampedFlipped ? `B⇄ of ${slug.faceA}` : 'Face A';
      pickBtn.append(
        el('span', 'slug-keycap', `${slug.keyHint} · INKED`),
        el('span', 'slug-letters', `${slug.stampedLetters[0]} | ${slug.stampedLetters[1]}`),
        el('span', 'slug-state', originLabel),
      );
    } else {
      const topLabel = slug.isFlipped ? `${slug.keyHint} · FACE B ⇄` : `${slug.keyHint} · FACE A`;
      const altLabel = slug.isPalindromic
        ? 'SAME BOTH'
        : slug.isFlipped
          ? `was A: ${slug.faceA}`
          : `⇄ B: ${slug.faceB}`;
      pickBtn.append(
        el('span', 'slug-keycap', topLabel),
        el('span', 'slug-letters', `${slug.letters[0]} | ${slug.letters[1]}`),
        el('span', 'slug-state', altLabel),
      );
    }

    const flipBtn = el('button', 'slug-flip-btn', '⇄');
    flipBtn.type = 'button';
    flipBtn.title = `Flip ${slug.faceA} ⇄ ${slug.faceB} (R)`;
    flipBtn.disabled = slug.used || slug.isPalindromic;
    flipBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      actions.flipSlugById(slug.id);
    });

    card.append(pickBtn, flipBtn);
    trayGrid.append(card);
  });

  trayWrap.append(trayHead, trayGrid);
  stage.append(trayWrap);

  // 5. Action Controls Row
  const controls = el('div', 'controls-row');
  const stampBtn = el('button', 'btn-primary', 'STAMP WORD [Enter]');
  stampBtn.type = 'button';
  stampBtn.id = 'btn-stamp';
  stampBtn.disabled = !evalRes?.ok;
  stampBtn.addEventListener('click', actions.stampSelected);

  const flipBtn = el('button', 'btn-secondary', '⇄ Flip Face [R]');
  flipBtn.type = 'button';
  flipBtn.id = 'btn-flip';
  flipBtn.disabled = !selectedSlug || selectedSlug.isPalindromic;
  flipBtn.addEventListener('click', () => selectedSlug && actions.flipSlugById(selectedSlug.id));

  const undoBtn = el('button', 'btn-secondary', '↶ Undo [Z]');
  undoBtn.type = 'button';
  undoBtn.id = 'btn-undo';
  undoBtn.disabled = proofState.history.length === 0;
  undoBtn.addEventListener('click', actions.undoMove);

  const hintBtn = el('button', 'btn-secondary', state.hintStage === 1 ? '💡 Show Slot [H]' : '💡 Smart Hint [H]');
  hintBtn.type = 'button';
  hintBtn.id = 'btn-hint';
  hintBtn.addEventListener('click', actions.requestHint);

  const resetBtn = el('button', 'btn-ghost', '↺ Reset');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', actions.resetProof);

  controls.append(stampBtn, flipBtn, undoBtn, hintBtn, resetBtn);
  stage.append(controls);

  return stage;
}

function renderPlayStage(state, actions) {
  const wrap = el('div', 'play-stage-wrap');
  if (state.showQuickRibbon) {
    wrap.append(renderQuickRuleRibbon(actions));
  }
  const layout = el('main', 'play-grid');
  layout.append(renderProofStrip(state.proof), renderPressBed(state, actions));
  wrap.append(layout);

  if (state.proofSolvedSummary) {
    wrap.append(renderProofSolvedOverlay(state, actions));
  }
  return wrap;
}

function renderProofSolvedOverlay(state, actions) {
  const s = state.proofSolvedSummary;
  const backdrop = el('div', 'overlay-backdrop');
  const card = el('div', 'modal-card approved-card');
  card.append(
    el('div', 'stamp-seal-inline', s.parStar ? 'APPROVED ★ AT PAR' : 'PROOF APPROVED'),
    el('h2', 'modal-title', `${s.startWord} → ${s.targetWord}`),
    el('p', 'modal-sub', `Printed in ${s.stampsUsed} stamps (Par ${s.par}) · ${s.chain.join(' → ')}`),
  );

  const breakdown = el('div', 'score-grid');
  const rows = [
    ['Base Proof', `+${s.breakdown.base}`],
    ['Par Bonus', `+${s.breakdown.parBonus}`],
    ['Double-Ink & Streak', `+${s.breakdown.doubleInkBonus}`],
    ['Flip Mastery', `+${s.breakdown.flipBonus}`],
    ['Rare-Type Ink (J/K/Q/V/W/X/Z)', `+${s.breakdown.rareBonus}`],
    ['Proof Total', `${s.breakdown.total} pts`],
  ];
  for (const [k, v] of rows) {
    const row = el('div', 'score-row');
    row.append(el('span', '', k), el('strong', '', v));
    breakdown.append(row);
  }
  card.append(breakdown);

  const isLast = state.proofIndex >= state.edition.proofs.length - 1;
  const nextBtn = el('button', 'btn-primary btn-lg', isLast ? 'VIEW EDITION CERTIFICATE →' : 'NEXT PROOF →');
  nextBtn.type = 'button';
  nextBtn.id = 'btn-next-proof';
  nextBtn.addEventListener('click', actions.advanceProof);
  card.append(nextBtn);

  backdrop.append(card);
  return backdrop;
}

function renderEndCertificate(state, actions) {
  const wrap = el('main', 'end-wrap');
  const cert = el('section', 'panel cert-panel');

  const stars = state.completedProofs.filter((p) => p?.parStar).length;
  const totalFlips = state.completedProofs.reduce((acc, p) => acc + (p?.flipsUsed ?? 0), 0);
  const totalDoubles = state.completedProofs.reduce((acc, p) => acc + (p?.doubleInks ?? 0), 0);
  const rank = rankForEdition(state.totalScore, stars, state.edition.proofs.length);

  const top = el('div', 'cert-header');
  const titleGroup = el('div', 'cert-titles');
  titleGroup.append(
    el('div', 'kicker-pill', `${state.edition.title.toUpperCase()} · EDITION COMPLETE`),
    el('h2', 'cert-rank', rank.title),
    el('p', 'cert-note', rank.note),
  );
  top.append(titleGroup, createWaxSealSvg(rank.grade));
  cert.append(top);

  const metrics = el('div', 'cert-metrics');
  const metricData = [
    ['EDITION SCORE', String(state.totalScore)],
    ['PAR STARS', `${stars} / ${state.edition.proofs.length}`],
    ['DOUBLE-INK SWAPS', String(totalDoubles)],
    ['SLUG FLIPS USED', String(totalFlips)],
  ];
  for (const [k, v] of metricData) {
    const box = el('div', 'metric-box');
    box.append(el('span', 'metric-label', k), el('strong', 'metric-value', v));
    metrics.append(box);
  }
  cert.append(metrics);

  const folioHead = el('div', 'panel-head folio-head', 'EDITION PROOF FOLIO · COMPLETE WORD CHAINS');
  cert.append(folioHead);

  const folio = el('div', 'folio-table');
  state.completedProofs.forEach((p, idx) => {
    const row = el('div', 'folio-row');
    row.append(
      el('span', 'folio-num', `#${idx + 1}`),
      el('span', 'folio-chain', p.chain.join(' → ')),
      el('span', p.parStar ? 'folio-par folio-par-star' : 'folio-par', `${p.stampsUsed}/${p.par} ${p.parStar ? '★' : 'stamps'}`),
      el('strong', 'folio-pts', `${p.breakdown.total} pts`),
    );
    folio.append(row);
  });
  cert.append(folio);

  const actionsRow = el('div', 'cert-actions');
  const nextEditionBtn = el('button', 'btn-primary btn-lg', `PLAY EDITION #${state.edition.number + 1} →`);
  nextEditionBtn.type = 'button';
  nextEditionBtn.id = 'btn-next-edition';
  nextEditionBtn.addEventListener('click', () => actions.startEditionNumber(state.edition.number + 1));

  const dailyBtn = el('button', 'btn-secondary', 'Play Daily Press');
  dailyBtn.type = 'button';
  dailyBtn.addEventListener('click', actions.startDailyEdition);

  const replayBtn = el('button', 'btn-secondary', 'Replay Edition');
  replayBtn.type = 'button';
  replayBtn.addEventListener('click', actions.replayEdition);

  const copyBtn = el('button', 'btn-ghost', state.copiedSheet ? 'Proof Sheet Copied ✓' : 'Copy Proof Sheet');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', actions.copyProofSheet);

  actionsRow.append(nextEditionBtn, dailyBtn, replayBtn, copyBtn);
  cert.append(actionsRow);

  wrap.append(cert);
  return wrap;
}

function renderRulesAndSolverModal(state, actions) {
  const backdrop = el('div', 'overlay-backdrop');
  const card = el('div', 'modal-card rules-modal-wide');

  const head = el('div', 'panel-head');
  head.append(
    el('span', '', `OVERPRINT MANUAL · ${state.proof.startWord} → ${state.proof.targetWord} (PAR ${state.proof.par})`),
    el('span', 'par-pill', '3,649 WORDS OFFLINE'),
  );
  card.append(head);

  const cols = el('div', 'rules-two-col');

  // Left: Rules & Scoring
  const left = el('div', 'rules-col');
  left.append(el('div', 'rules-subhead', 'Rules, Reversible Slugs & Combos'));
  const bullets = [
    ['Dual-Face Brass Slugs', 'Every slug has Face A & Face B (e.g. R|A ⇄ A|R). Flip anytime with [R], ⇄, or right-click.'],
    ['2-Slot Overprint', 'Slide across Slots 1–2, 2–3, 3–4, or 4–5 and pull the lever [Enter] to overwrite both letters into an unused word.'],
    ['Double-Ink Streak', 'Chain stamps that overwrite both letters to build ×1.5 and ×2.0 combo multipliers (+45 / +60 pts).'],
    ['Rare-Type Ink & Par', 'Inking J, K, Q, V, W, X, or Z scores +20 Rare Ink; solving within Par awards a ★ Star.'],
  ];
  bullets.forEach(([t, d]) => {
    const item = el('div', 'manual-item');
    item.append(el('div', 'manual-item-title', t), el('div', 'manual-item-body', d));
    left.append(item);
  });

  // Right: Live BFS Solver Insight for current proof
  const right = el('div', 'rules-col solver-box');
  right.append(el('div', 'rules-subhead', `Live BFS Solver · ${state.proof.currentWord} → ${state.proof.targetWord}`));
  const hintData = state.activeHint;
  if (hintData?.solvable && hintData.path?.length) {
    right.append(el('div', 'solver-status solver-ok', `Optimal path found: ${hintData.path.length} stamps remaining`));
    const stepsList = el('div', 'solver-steps');
    hintData.path.forEach((step, idx) => {
      const slug = state.proof.tray.find((s) => s.id === step.slugId);
      const sRow = el('div', 'solver-step-row');
      const flipNote = step.targetFlipped ? `Flip ${slug?.faceA} → ${step.letters} (B⇄)` : `${step.letters} (Face A)`;
      sRow.append(
        el('span', 'solver-num', String(idx + 1)),
        el('span', 'solver-desc', `Slug #${slug?.keyHint} [${flipNote}] @ Slots ${step.windowIndex + 1}–${step.windowIndex + 2}`),
        el('strong', 'solver-word', `→ ${step.nextWord}`),
      );
      stepsList.append(sRow);
    });
    right.append(stepsList);
  } else {
    right.append(el('div', 'solver-status', 'Press [H] during play for adaptive step-by-step solver guidance, or Reset/Undo from any dead end.'));
  }

  const keysRow = el('div', 'keys-strip');
  [['1–7', 'Slug'], ['R', 'Flip'], ['←/→', 'Slide'], ['Enter', 'Stamp'], ['Z', 'Undo'], ['H', 'Hint']].forEach(([k, lbl]) => {
    const kb = el('div', 'key-badge');
    kb.append(el('kbd', 'kbd-cap', k), el('span', 'kbd-desc', lbl));
    keysRow.append(kb);
  });
  right.append(keysRow);

  cols.append(left, right);
  card.append(cols);

  const btnRow = el('div', 'modal-actions-row');
  const closeBtn = el('button', 'btn-primary', 'Back to Press [Esc]');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', actions.toggleRules);
  btnRow.append(closeBtn);
  card.append(btnRow);

  backdrop.append(card);
  return backdrop;
}

/** Render the entire OVERPRINT application into `root`. */
export function renderApp(root, state, actions) {
  root.replaceChildren();
  root.append(renderMasthead(state, actions));
  if (state.screen === 'end') {
    root.append(renderEndCertificate(state, actions));
  } else {
    root.append(renderPlayStage(state, actions));
  }
  if (state.showRules) {
    root.append(renderRulesAndSolverModal(state, actions));
  }
}
