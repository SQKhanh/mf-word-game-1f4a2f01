// Tactile letterpress DOM renderer for OVERPRINT.
// Designed for instant at-a-glance readability at 1280x800 and when shrunk into contact sheets.

import { evaluatePlacement, rankForEdition, WINDOW_COUNT } from './press-rules.js';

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
  titleWrap.append(
    el('h1', 'brand-name', 'OVERPRINT'),
    el('span', 'brand-tag', `Edition #${state.edition.number} · ${state.edition.title}`),
  );
  brand.append(mark, titleWrap);

  const progress = el('div', 'proof-meter');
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
  const meterLabel = state.screen === 'end'
    ? '5 / 5 Proofs Printed'
    : `Proof ${state.proofIndex + 1} / ${state.edition.proofs.length}`;
  progress.append(pips, el('span', 'meter-label', meterLabel));

  const hud = el('div', 'hud-pills');
  const scorePill = el('div', 'hud-pill');
  scorePill.append(el('span', 'hud-key', 'SCORE'), el('strong', 'hud-val', String(state.totalScore)));

  const starPill = el('div', 'hud-pill');
  const stars = state.completedProofs.filter((p) => p?.parStar).length;
  starPill.append(el('span', 'hud-key', 'PAR ★'), el('strong', 'hud-val', `${stars}/${state.edition.proofs.length}`));

  const helpBtn = el('button', 'icon-btn', '? Rules');
  helpBtn.type = 'button';
  helpBtn.title = 'Show Rules & Controls (?)';
  helpBtn.addEventListener('click', actions.toggleRules);

  const muteBtn = el('button', 'icon-btn', state.muted ? 'Muted' : 'Sound');
  muteBtn.type = 'button';
  muteBtn.title = 'Toggle Press Sound';
  muteBtn.addEventListener('click', actions.toggleMute);

  hud.append(scorePill, starPill, helpBtn, muteBtn);
  bar.append(brand, progress, hud);
  return bar;
}

function renderStartSpread(state, actions) {
  const spread = el('main', 'start-spread');

  // Left hero: Title, live press-bed visual diagram, and Start CTA
  const hero = el('section', 'panel hero-panel');
  hero.append(
    el('div', 'kicker-pill', 'ORIGINAL REVERSIBLE LETTERPRESS WORD GAME'),
    el('h2', 'hero-headline', 'Stamp 2-letter brass slugs. Flip them to morph every word.'),
    el('p', 'hero-lead', 'Morph each 5-letter Start Word into the Target Word within Par using reversible brass type slugs across four 2-slot windows.'),
  );

  const diagram = el('div', 'example-press');
  diagram.append(el('div', 'example-caption', 'HOW ONE OVERPRINT WORKS'));

  const exRow = el('div', 'example-chain');
  const startBadge = el('div', 'ex-word');
  'STONE'.split('').forEach((ch, idx) => {
    const t = el('span', idx === 2 || idx === 3 ? 'ex-tile ex-hot' : 'ex-tile', ch);
    startBadge.append(t);
  });

  const slugDemo = el('div', 'ex-slug-box');
  slugDemo.append(
    el('span', 'ex-slug-pill', '[ R | A ]'),
    el('span', 'ex-flip-arrow', '⇄ Flip [R] → [ A | R ]'),
  );

  const outBadge = el('div', 'ex-word');
  'STARE'.split('').forEach((ch, idx) => {
    const t = el('span', idx === 2 || idx === 3 ? 'ex-tile ex-inked' : 'ex-tile', ch);
    outBadge.append(t);
  });

  exRow.append(startBadge, el('span', 'ex-op', '+'), slugDemo, el('span', 'ex-op', '→'), outBadge);
  diagram.append(exRow);
  hero.append(diagram);

  const ctaRow = el('div', 'cta-row');
  const startBtn = el('button', 'btn-primary btn-lg', `START EDITION #${state.edition.number} →`);
  startBtn.type = 'button';
  startBtn.id = 'btn-start-edition';
  startBtn.addEventListener('click', actions.startEdition);

  const nextSeedBtn = el('button', 'btn-secondary', 'Try Seeded Edition #4');
  nextSeedBtn.type = 'button';
  nextSeedBtn.addEventListener('click', () => actions.startSeededEdition(4));

  ctaRow.append(startBtn, nextSeedBtn);
  hero.append(ctaRow);

  // Right manual card: Rules, Wordplay Twist, and Controls
  const manual = el('aside', 'panel manual-panel');
  manual.append(el('div', 'panel-head', 'PRINTSHOP MANUAL · RULES & CONTROLS'));

  const rulesList = el('div', 'manual-list');
  const items = [
    ['1. Pick a Brass Slug', 'Choose any 2-letter slug from your tray (Click or keys 1–7). Each slug stamps once per proof.'],
    ['2. Flip the Reversible Type', 'Press R (or right-click / ⇄) to reverse a slug’s letters ([L|A] ⇄ [A|L]). Essential for tricky bridges!'],
    ['3. Slide & Stamp Over 2 Slots', 'Slide the carriage across windows 1–2, 2–3, 3–4, or 4–5 (←/→ or click) and press Enter / Stamp to overwrite both letters into a valid word.'],
    ['4. Beat Par & Score Bonuses', 'Change both letters for +30 Double-Ink, use Flipped slugs for +25, and finish within Par for a ★ Star across all 5 Proofs.'],
  ];
  for (const [head, body] of items) {
    const item = el('div', 'manual-item');
    item.append(el('div', 'manual-item-title', head), el('div', 'manual-item-body', body));
    rulesList.append(item);
  }
  manual.append(rulesList);

  const keysStrip = el('div', 'keys-strip');
  const keys = [
    ['1–7', 'Select Slug'],
    ['R', 'Flip Slug'],
    ['← / →', 'Slide Window'],
    ['Enter', 'Stamp'],
    ['Z', 'Undo'],
    ['H', 'Smart Hint'],
  ];
  for (const [k, label] of keys) {
    const kItem = el('div', 'key-badge');
    kItem.append(el('kbd', 'kbd-cap', k), el('span', 'kbd-desc', label));
    keysStrip.append(kItem);
  }
  manual.append(keysStrip);

  spread.append(hero, manual);
  return spread;
}

function renderProofStrip(proofState) {
  const panel = el('aside', 'panel strip-panel');
  const head = el('div', 'panel-head');
  head.append(
    el('span', '', 'PROOF STRIP'),
    el('span', 'par-pill', `PAR ${proofState.par}`),
  );
  panel.append(head);

  const meta = el('div', 'proof-meta-title', proofState.title);
  panel.append(meta);

  const list = el('div', 'strip-list');

  // Row 0: Start word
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

    const badgeText = step.flipped ? `${step.slugLetters} ⇄` : step.slugLetters;
    const tag = el('span', step.changedCount === 2 ? 'strip-tag tag-double' : 'strip-tag', badgeText);

    row.append(el('span', 'strip-idx', String(idx + 1)), wordEl, tag);
    list.append(row);
  });

  panel.append(list);

  const stats = el('div', 'strip-footer');
  const stampsLeft = proofState.tray.filter((s) => !s.used).length;
  stats.append(
    el('div', 'strip-stat', `Stamps: ${proofState.history.length} / Par ${proofState.par}`),
    el('div', 'strip-stat', `Unused Slugs: ${stampsLeft}`),
  );
  panel.append(stats);
  return panel;
}

function renderPressBed(state, actions) {
  const proofState = state.proof;
  const stage = el('section', 'panel press-panel');

  const selectedSlug = proofState.tray.find((s) => s.id === state.selectedSlugId && !s.used) ?? null;
  const evalRes = selectedSlug ? evaluatePlacement(proofState, selectedSlug, state.windowIndex) : null;

  // 1. Target Rail
  const targetBand = el('div', 'target-rail');
  const railLabel = el('div', 'rail-label');
  railLabel.append(el('span', 'rail-title', 'TARGET PROOF'), el('span', 'rail-sub', 'Match all 5 letters to approve'));
  const targetTiles = el('div', 'target-tiles');
  proofState.targetWord.split('').forEach((ch, idx) => {
    const locked = proofState.currentWord[idx] === ch;
    const tile = el('div', locked ? 'target-tile target-locked' : 'target-tile', ch);
    targetTiles.append(tile);
  });
  targetBand.append(railLabel, targetTiles);
  stage.append(targetBand);

  // 2. Active Press Bed + Stamp Carriage
  const bedWrap = el('div', 'press-bed-wrap');

  // Window selector tabs above bed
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

  // Carriage indicator sitting over the active 2 slots
  const carriageRow = el('div', 'carriage-row');
  for (let i = 0; i < 5; i++) {
    if (i === state.windowIndex) {
      const carriage = el('div', 'carriage-clamp');
      if (selectedSlug) {
        carriage.classList.add(evalRes?.ok ? 'carriage-valid' : 'carriage-warn');
        const label = selectedSlug.flipped ? `${selectedSlug.letters[0]} | ${selectedSlug.letters[1]} ⇄` : `${selectedSlug.letters[0]} | ${selectedSlug.letters[1]}`;
        carriage.append(el('span', 'carriage-letters', label));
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

  // 5-letter Press Bed Tiles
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

    tile.addEventListener('click', () => {
      const nextWin = Math.min(WINDOW_COUNT - 1, i === 4 ? 3 : i);
      actions.setWindow(nextWin);
    });
    bedTiles.append(tile);
  }
  bedWrap.append(bedTiles);
  stage.append(bedWrap);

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
      el('span', 'fb-badge', evalRes.ok ? 'READY' : 'PREVIEW'),
      el('span', 'fb-text', evalRes.reason),
    );
  } else {
    feedback.classList.add('fb-info');
    feedback.append(
      el('span', 'fb-badge', 'PRESS'),
      el('span', 'fb-text', 'Select a brass slug below (1–7), flip with [R], slide with [←/→], and press [Enter] to stamp.'),
    );
  }
  stage.append(feedback);

  // 4. Brass Slug Tray
  const trayWrap = el('div', 'tray-section');
  const trayHead = el('div', 'tray-head');
  trayHead.append(
    el('span', 'tray-title', 'BRASS SLUG TRAY (REVERSIBLE ⇄)'),
    el('span', 'tray-tip', 'Click slug to arm · Click ⇄ or press R to flip letters'),
  );
  const trayGrid = el('div', 'slug-tray');

  proofState.tray.forEach((slug) => {
    const isSelected = state.selectedSlugId === slug.id && !slug.used;
    const isHintedSlug = state.hintStage >= 1 && state.activeHint?.solvable && state.activeHint.move.slugId === slug.id;
    const card = el('div', 'slug-card');
    if (slug.used) card.classList.add('slug-used');
    if (isSelected) card.classList.add('slug-selected');
    if (isHintedSlug) card.classList.add('slug-hinted');

    const pickBtn = el('button', 'slug-pick-btn');
    pickBtn.type = 'button';
    pickBtn.disabled = slug.used;
    pickBtn.addEventListener('click', () => actions.selectSlug(slug.id));
    pickBtn.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (!slug.used) actions.flipSlugById(slug.id);
    });

    const keyTag = el('span', 'slug-keycap', slug.keyHint);
    const pair = el('span', 'slug-letters', `${slug.letters[0]} | ${slug.letters[1]}`);
    const flipState = el('span', 'slug-state', slug.used ? 'INKED' : slug.flipped ? 'FLIPPED ⇄' : 'FACE A');
    pickBtn.append(keyTag, pair, flipState);

    const flipBtn = el('button', 'slug-flip-btn', '⇄');
    flipBtn.type = 'button';
    flipBtn.title = `Flip ${slug.letters} (R)`;
    flipBtn.disabled = slug.used;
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

  const flipBtn = el('button', 'btn-secondary', '⇄ Flip [R]');
  flipBtn.type = 'button';
  flipBtn.id = 'btn-flip';
  flipBtn.disabled = !selectedSlug;
  flipBtn.addEventListener('click', () => selectedSlug && actions.flipSlugById(selectedSlug.id));

  const undoBtn = el('button', 'btn-secondary', '↶ Undo [Z]');
  undoBtn.type = 'button';
  undoBtn.id = 'btn-undo';
  undoBtn.disabled = proofState.history.length === 0;
  undoBtn.addEventListener('click', actions.undoMove);

  const hintBtn = el('button', 'btn-secondary', state.hintStage === 1 ? '💡 Hint: Show Slot [H]' : '💡 Hint [H]');
  hintBtn.type = 'button';
  hintBtn.id = 'btn-hint';
  hintBtn.addEventListener('click', actions.requestHint);

  const resetBtn = el('button', 'btn-ghost', '↺ Reset Proof');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', actions.resetProof);

  controls.append(stampBtn, flipBtn, undoBtn, hintBtn, resetBtn);
  stage.append(controls);

  return stage;
}

function renderPlayStage(state, actions) {
  const layout = el('main', 'play-grid');
  layout.append(renderProofStrip(state.proof), renderPressBed(state, actions));
  if (state.proofSolvedSummary) {
    layout.append(renderProofSolvedOverlay(state, actions));
  }
  return layout;
}

function renderProofSolvedOverlay(state, actions) {
  const s = state.proofSolvedSummary;
  const backdrop = el('div', 'overlay-backdrop');
  const card = el('div', 'modal-card approved-card');
  card.append(
    el('div', 'stamp-seal-inline', s.parStar ? 'APPROVED ★ AT PAR' : 'PROOF APPROVED'),
    el('h2', 'modal-title', `${s.startWord} → ${s.targetWord}`),
    el('p', 'modal-sub', `Printed in ${s.stampsUsed} stamps (Par ${s.par}) · Chain: ${s.chain.join(' → ')}`),
  );

  const breakdown = el('div', 'score-grid');
  const rows = [
    ['Base Proof', `+${s.breakdown.base}`],
    ['Par Bonus', `+${s.breakdown.parBonus}`],
    ['Double-Ink Swaps', `+${s.breakdown.doubleInkBonus}`],
    ['Flip Mastery', `+${s.breakdown.flipBonus}`],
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
  const seal = el('div', 'wax-seal');
  seal.append(el('span', 'seal-grade', rank.grade), el('span', 'seal-sub', 'SEAL'));

  const titleGroup = el('div', 'cert-titles');
  titleGroup.append(
    el('div', 'kicker-pill', `EDITION #${state.edition.number} · ${state.edition.title.toUpperCase()} COMPLETE`),
    el('h2', 'cert-rank', rank.title),
    el('p', 'cert-note', rank.note),
  );
  top.append(titleGroup, seal);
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

  const folioHead = el('div', 'panel-head folio-head', 'EDITION PROOF FOLIO');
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
  nextEditionBtn.addEventListener('click', () => actions.startSeededEdition(state.edition.number + 1));

  const replayBtn = el('button', 'btn-secondary', 'Replay This Edition');
  replayBtn.type = 'button';
  replayBtn.addEventListener('click', actions.replayEdition);

  const copyBtn = el('button', 'btn-ghost', state.copiedSheet ? 'Proof Sheet Copied ✓' : 'Copy Proof Sheet');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', actions.copyProofSheet);

  actionsRow.append(nextEditionBtn, replayBtn, copyBtn);
  cert.append(actionsRow);

  wrap.append(cert);
  return wrap;
}

function renderRulesModal(actions) {
  const backdrop = el('div', 'overlay-backdrop');
  const card = el('div', 'modal-card rules-modal');
  card.append(
    el('div', 'panel-head', 'OVERPRINT · PRINTSHOP RULES'),
    el('p', 'modal-sub', 'Morph the Start Word into the Target Word by stamping 2-letter reversible brass slugs across any of the 4 adjacent 2-slot windows.'),
  );
  const bullets = [
    'Each brass slug stamps once per proof and overwrites 2 adjacent letters simultaneously.',
    'Press R or click ⇄ to flip a slug’s letters ([L|A] ⇄ [A|L]) before stamping.',
    'Every stamped result must be an unused 5-letter English word in the press lexicon.',
    'Double-Ink (changing both letters in one stamp) awards +30 bonus points.',
    'Finish within Par for a ★ Star; use Undo (Z) or adaptive Smart Hint (H) anytime.',
  ];
  const ul = el('ul', 'rules-ul');
  bullets.forEach((b) => ul.append(el('li', '', b)));
  card.append(ul);

  const closeBtn = el('button', 'btn-primary', 'Back to Press [Esc]');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', actions.toggleRules);
  card.append(closeBtn);

  backdrop.append(card);
  return backdrop;
}

/** Render the entire OVERPRINT application into `root`. */
export function renderApp(root, state, actions) {
  root.replaceChildren();
  root.append(renderMasthead(state, actions));
  if (state.screen === 'start') {
    root.append(renderStartSpread(state, actions));
  } else if (state.screen === 'play') {
    root.append(renderPlayStage(state, actions));
  } else {
    root.append(renderEndCertificate(state, actions));
  }
  if (state.showRules) {
    root.append(renderRulesModal(actions));
  }
}
