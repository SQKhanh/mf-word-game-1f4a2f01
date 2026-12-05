// High-contrast midnight nautical SVG & DOM renderer for LIGHTKEEPER.

import { axialToPixel, hexPolygonPoints } from './hex-grid.js';
import { validateWordPath } from './echo-engine.js';
import { CAMPAIGN_CHARTS } from './harbor-puzzles.js';
import { getLexiconSize } from './lexicon.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HEX_RADIUS = 43;
const CENTER_X = 330;
const CENTER_Y = 304;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function renderMasthead(uiState, actions) {
  const { game, screen, muted } = uiState;
  const bar = el('header', 'masthead');

  const brand = el('div', 'brand-lockup');
  const mark = el('div', 'brand-mark', 'LK');
  const titles = el('div', 'brand-titles');
  titles.append(
    el('h1', 'brand-name', 'LIGHTKEEPER'),
    el('span', 'brand-sub', `${game.chartName} · Hex & Echo`),
  );
  brand.append(mark, titles);

  const modes = el('div', 'mode-strip');
  const modeDefs = [
    { id: 'c1', label: 'I', active: game.mode === 'campaign' && game.chartId === 1, fn: () => actions.loadCampaign(1) },
    { id: 'c2', label: 'II', active: game.mode === 'campaign' && game.chartId === 2, fn: () => actions.loadCampaign(2) },
    { id: 'c3', label: 'III', active: game.mode === 'campaign' && game.chartId === 3, fn: () => actions.loadCampaign(3) },
    { id: 'c4', label: 'IV', active: game.mode === 'campaign' && game.chartId === 4, fn: () => actions.loadCampaign(4) },
    { id: 'daily', label: 'Daily Tide', active: game.mode === 'daily', fn: actions.loadDaily },
    { id: 'seeded', label: 'Seeded Sea', active: game.mode === 'seeded', fn: actions.loadSeeded },
  ];
  modeDefs.forEach((m) => {
    const btn = el('button', `mode-btn${m.active ? ' mode-btn-active' : ''}`, m.label);
    btn.type = 'button';
    btn.id = `btn-mode-${m.id}`;
    btn.addEventListener('click', m.fn);
    modes.append(btn);
  });

  const hud = el('div', 'hud-group');
  const lhPill = el('div', 'hud-pill hud-pill-lh');
  lhPill.append(el('span', 'hud-label', 'LIGHTHOUSES'), el('strong', 'hud-val', `${game.litLighthouses} / 3`));
  lhPill.querySelector('.hud-val').id = 'hud-lighthouses';

  const movesPill = el('div', 'hud-pill');
  movesPill.append(el('span', 'hud-label', 'MOVES'), el('strong', 'hud-val', `${game.movesUsed} / ${game.maxMoves}`));
  movesPill.querySelector('.hud-val').id = 'hud-moves';

  const scoreVal = game.victory ? game.finalScore : game.score;
  const scorePill = el('div', 'hud-pill hud-pill-score');
  scorePill.append(el('span', 'hud-label', 'SCORE'), el('strong', 'hud-val', String(scoreVal)));
  scorePill.querySelector('.hud-val').id = 'hud-score';

  const chartsBtn = el('button', `hud-btn${screen === 'charts' ? ' hud-btn-active' : ''}`, screen === 'charts' ? '← Return to Sea' : '🗺 Charts & Rules');
  chartsBtn.type = 'button';
  chartsBtn.id = 'btn-charts';
  chartsBtn.addEventListener('click', actions.toggleChartsScreen);

  const muteBtn = el('button', 'hud-btn', muted ? 'Muted' : 'Audio');
  muteBtn.type = 'button';
  muteBtn.addEventListener('click', actions.toggleMute);

  hud.append(lhPill, movesPill, scorePill, chartsBtn, muteBtn);
  bar.append(brand, modes, hud);
  return bar;
}

function buildHexBoardSvg(uiState, actions, interactive = true) {
  const { game, selectedPath, activeHint } = uiState;
  const svg = svgEl('svg', {
    id: 'hex-board-svg',
    class: 'hex-board-svg',
    viewBox: '0 0 660 608',
    width: '100%',
    height: '100%',
  });

  const defs = svgEl('defs');

  // Gold lit tile gradient
  const goldGrad = svgEl('linearGradient', { id: 'goldHex', x1: '0', y1: '0', x2: '0', y2: '1' });
  goldGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#fde047' }),
    svgEl('stop', { offset: '55%', 'stop-color': '#f59e0b' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#b45309' }),
  );

  // Cyan shattered reef gradient
  const echoGrad = svgEl('linearGradient', { id: 'echoHex', x1: '0', y1: '0', x2: '0', y2: '1' });
  echoGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#67e8f9' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#0284c7' }),
  );

  // Lighthouse sweep beam gradient
  const coneGrad = svgEl('radialGradient', { id: 'beaconCone', cx: '50%', cy: '50%', r: '50%' });
  coneGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': 'rgba(253, 224, 71, 0.55)' }),
    svgEl('stop', { offset: '100%', 'stop-color': 'rgba(253, 224, 71, 0)' }),
  );

  defs.append(goldGrad, echoGrad, coneGrad);
  svg.append(defs);

  // Nautical chart rings & subtle compass crosshairs
  const bgGroup = svgEl('g', { class: 'nautical-bg' });
  for (const rRing of [130, 225, 292]) {
    bgGroup.append(svgEl('circle', {
      cx: CENTER_X,
      cy: CENTER_Y,
      r: rRing,
      fill: 'none',
      stroke: 'rgba(148, 163, 184, 0.14)',
      'stroke-width': 1.2,
      'stroke-dasharray': rRing === 225 ? '6 5' : 'none',
    }));
  }
  bgGroup.append(
    svgEl('line', { x1: 20, y1: CENTER_Y, x2: 640, y2: CENTER_Y, stroke: 'rgba(148,163,184,0.1)', 'stroke-width': 1 }),
    svgEl('line', { x1: CENTER_X, y1: 18, x2: CENTER_X, y2: 590, stroke: 'rgba(148,163,184,0.1)', 'stroke-width': 1 }),
  );
  svg.append(bgGroup);

  // Sweeping Lighthouse Searchlight Cones behind lit Lighthouses
  const conesGroup = svgEl('g', { class: 'lighthouse-cones' });
  for (const hex of game.hexes.values()) {
    if (hex.role === 'lighthouse' && hex.lighthouseLit) {
      const { x, y } = axialToPixel(hex.q, hex.r, HEX_RADIUS, CENTER_X, CENTER_Y);
      const dx = CENTER_X - x;
      const dy = CENTER_Y - y;
      const angle = Math.atan2(dy, dx);
      const spread = 0.42;
      const reach = 190;
      const x1 = x + Math.cos(angle - spread) * reach;
      const y1 = y + Math.sin(angle - spread) * reach;
      const x2 = x + Math.cos(angle + spread) * reach;
      const y2 = y + Math.sin(angle + spread) * reach;
      conesGroup.append(svgEl('polygon', {
        points: `${x},${y} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
        fill: 'url(#beaconCone)',
      }));
    }
  }
  svg.append(conesGroup);

  // Echo Burst cyan shockwave highlights on ring hexes
  if (game.lastEchoBurst) {
    const burstGroup = svgEl('g', { class: 'echo-burst-rings' });
    for (const key of game.lastEchoBurst.ringKeys) {
      const h = game.hexes.get(key);
      if (!h) continue;
      const { x, y } = axialToPixel(h.q, h.r, HEX_RADIUS, CENTER_X, CENTER_Y);
      burstGroup.append(svgEl('polygon', {
        points: hexPolygonPoints(x, y, HEX_RADIUS + 4),
        fill: 'rgba(34, 211, 238, 0.12)',
        stroke: '#22d3ee',
        'stroke-width': 2,
        'stroke-dasharray': '5 3',
      }));
    }
    svg.append(burstGroup);
  }

  // Render the 37 Hex Tiles (polygons first, then beams behind crisp top text labels!)
  const hexesGroup = svgEl('g', { class: 'hexes-layer' });
  const labelsGroup = svgEl('g', { class: 'hex-labels-layer', 'pointer-events': 'none' });
  for (const hex of game.hexes.values()) {
    const { x, y } = axialToPixel(hex.q, hex.r, HEX_RADIUS, CENTER_X, CENTER_Y);
    const traceIdx = selectedPath.indexOf(hex.key);
    const isSelected = traceIdx >= 0;
    const isAnchor = hex.key === game.anchorKey;
    const isHinted = activeHint?.found && (activeHint.startKey === hex.key || activeHint.nextKey === hex.key);
    const isFrozenReef = hex.role === 'reef' && !hex.cracked;
    const isCrackedReef = hex.role === 'reef' && hex.cracked;

    const g = svgEl('g', {
      class: 'hex-node',
      'data-key': hex.key,
      'data-letter': hex.letter,
      'data-lit': hex.lit ? 'true' : 'false',
      'data-role': hex.role,
      'data-lh-lit': hex.role === 'lighthouse' ? (hex.lighthouseLit ? 'true' : 'false') : 'na',
    });

    if (interactive && !game.victory) {
      g.style.cursor = isFrozenReef ? 'not-allowed' : 'pointer';
      g.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        actions.startTraceAt(hex.key);
      });
      g.addEventListener('pointerenter', (ev) => {
        if (ev.buttons === 1) actions.extendTraceTo(hex.key);
      });
    }

    let fill = '#1e293b';
    let stroke = '#64748b';
    let strokeWidth = 2.2;
    let textColor = '#f8fafc';

    if (isFrozenReef) {
      fill = '#0c4a6e';
      stroke = '#22d3ee';
      strokeWidth = 2.4;
      textColor = '#bae6fd';
    } else if (isCrackedReef) {
      fill = 'url(#echoHex)';
      stroke = '#ecfeff';
      strokeWidth = 2.6;
      textColor = '#082f49';
    } else if (hex.lit) {
      fill = 'url(#goldHex)';
      stroke = '#fef08a';
      strokeWidth = 2.6;
      textColor = '#09111e';
    }

    if (isSelected) {
      stroke = '#ffffff';
      strokeWidth = 4;
    } else if (isHinted) {
      stroke = '#22d3ee';
      strokeWidth = 3.8;
    }

    g.append(svgEl('polygon', {
      points: hexPolygonPoints(x, y, HEX_RADIUS - 2),
      fill,
      stroke,
      'stroke-width': strokeWidth,
    }));

    // Unlit Lighthouse Goal outer dashed target ring
    if (hex.role === 'lighthouse' && !hex.lighthouseLit) {
      g.append(svgEl('polygon', {
        points: hexPolygonPoints(x, y, HEX_RADIUS - 7),
        fill: 'none',
        stroke: '#f59e0b',
        'stroke-width': 1.8,
        'stroke-dasharray': '4 3',
      }));
    }

    // Active Tidal Anchor ◎ outer halo
    if (isAnchor && !game.victory) {
      g.append(svgEl('circle', {
        cx: x,
        cy: y,
        r: HEX_RADIUS - 10,
        fill: 'none',
        stroke: '#fffbeb',
        'stroke-width': 1.6,
        'stroke-dasharray': '3 3',
      }));
    }

    // Role Badge at top of hex
    let topBadge = '';
    let badgeColor = textColor;
    if (hex.role === 'harbor') {
      topBadge = '⚓ HARBOR';
      badgeColor = '#09111e';
    } else if (hex.role === 'lighthouse') {
      topBadge = hex.lighthouseLit ? '🗼 LIT' : '🗼 CAPE';
      badgeColor = hex.lighthouseLit ? '#09111e' : '#fbbf24';
    } else if (isFrozenReef) {
      topBadge = '❄ REEF';
      badgeColor = '#67e8f9';
    } else if (isCrackedReef) {
      topBadge = '✦ OPEN';
      badgeColor = '#082f49';
    } else if (hex.role === 'beacon') {
      topBadge = hex.beaconClaimed ? '✓ ×2' : '◆ ×2';
      badgeColor = hex.lit ? '#09111e' : '#34d399';
    }

    if (topBadge) {
      const bText = svgEl('text', {
        x,
        y: y - 16,
        'text-anchor': 'middle',
        fill: badgeColor,
        'font-family': 'Segoe UI, sans-serif',
        'font-size': '9.2',
        'font-weight': '800',
        'letter-spacing': '0.4',
      });
      bText.textContent = topBadge;
      labelsGroup.append(bText);
    }

    // Main Hex Letter (high contrast >= 25px, painted above beams so beams never obscure text)
    const letterEl = svgEl('text', {
      x,
      y: y + (topBadge ? 11 : 9),
      'text-anchor': 'middle',
      fill: textColor,
      'font-family': 'Segoe UI, system-ui, sans-serif',
      'font-size': '27',
      'font-weight': '900',
    });
    letterEl.textContent = hex.letter;
    labelsGroup.append(letterEl);

    // Anchor ◎ marker or selection step number at bottom
    if (isSelected) {
      labelsGroup.append(svgEl('circle', { cx: x, cy: y + 26, r: 9, fill: '#09111e', stroke: '#ffffff', 'stroke-width': 1.5 }));
      const numEl = svgEl('text', {
        x,
        y: y + 29.5,
        'text-anchor': 'middle',
        fill: '#fde047',
        'font-family': 'Consolas, monospace',
        'font-size': '11',
        'font-weight': '900',
      });
      numEl.textContent = String(traceIdx + 1);
      labelsGroup.append(numEl);
    } else if (isAnchor && !game.victory) {
      const ancEl = svgEl('text', {
        x,
        y: y + 28,
        'text-anchor': 'middle',
        fill: '#09111e',
        'font-family': 'Segoe UI, sans-serif',
        'font-size': '10.5',
        'font-weight': '900',
      });
      ancEl.textContent = '◎ +40';
      labelsGroup.append(ancEl);
    }

    hexesGroup.append(g);
  }
  svg.append(hexesGroup);

  // Committed Light Beams overlay linking each logged word path (underneath labelsGroup!)
  const beamsGroup = svgEl('g', { class: 'committed-beams', 'pointer-events': 'none' });
  for (const entry of game.log) {
    const pts = entry.pathKeys.map((k) => {
      const h = game.hexes.get(k);
      const { x, y } = axialToPixel(h.q, h.r, HEX_RADIUS, CENTER_X, CENTER_Y);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    beamsGroup.append(svgEl('polyline', {
      points: pts,
      fill: 'none',
      stroke: entry.echoMult > 1 ? '#22d3ee' : 'rgba(255, 251, 235, 0.85)',
      'stroke-width': entry.echoMult > 1 ? 5 : 3.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      opacity: '0.62',
    }));
  }

  // Active tracing polyline
  if (selectedPath.length >= 2) {
    const pts = selectedPath.map((k) => {
      const h = game.hexes.get(k);
      const { x, y } = axialToPixel(h.q, h.r, HEX_RADIUS, CENTER_X, CENTER_Y);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    beamsGroup.append(svgEl('polyline', {
      points: pts,
      fill: 'none',
      stroke: '#ffffff',
      'stroke-width': 4.5,
      'stroke-dasharray': '7 4',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }));
  }
  svg.append(beamsGroup, labelsGroup);

  return svg;
}

function renderPlayView(uiState, actions) {
  const { game, selectedPath, activeHint } = uiState;
  const grid = el('main', 'play-layout');

  // Left: 37-Hex Tidal Map
  const mapCard = el('section', 'panel map-panel');
  const mapTop = el('div', 'map-topbar');
  mapTop.append(
    el('span', 'map-title', `${game.chartName.toUpperCase()} · 37-HEX SEA CHART`),
    el('span', 'map-legend', '⚓ Harbor · 🗼 3 Capes · ❄ Reef (Echo Breaks) · ◆ ×2 Beacon'),
  );
  const svgWrap = el('div', 'svg-stage');
  svgWrap.append(buildHexBoardSvg(uiState, actions, true));
  mapCard.append(mapTop, svgWrap);

  // Right: Compact Rules + Live Trace/Status + Voyage Log + Controls
  const side = el('aside', 'side-panel');

  // 1. Compact How To Play Card (always visible, crisp contrast, zero modal blocking)
  const rulesCard = el('div', 'panel howto-card');
  const rHead = el('div', 'card-head');
  rHead.append(
    el('span', '', 'HOW TO PLAY · 2 TIDAL TWISTS'),
    el('span', 'lex-badge', `${getLexiconSize().toLocaleString('en-US')} WORDS`),
  );
  rulesCard.append(rHead);

  const twists = el('div', 'twist-rows');
  const t1 = el('div', 'twist-row');
  t1.append(
    el('span', 'twist-tag tag-amber', 'GOAL'),
    el('span', 'twist-txt', 'Connect 3–8 adjacent letters from any gold tile to light all 3 Lighthouses in 8 moves.'),
  );
  const t2 = el('div', 'twist-row');
  t2.append(
    el('span', 'twist-tag tag-gold', '◎ ANCHOR +40'),
    el('span', 'twist-txt', 'Begin your next word on the last lit hex (◎) to earn +40 Tidal Anchor bonus.'),
  );
  const t3 = el('div', 'twist-row');
  t3.append(
    el('span', 'twist-tag tag-cyan', '✦ ECHO ×2'),
    el('span', 'twist-txt', 'Play an anagram of any logged word (STAR → RATS) or 6+ letters for ×2 & shatter adjacent ❄ Reefs!'),
  );
  twists.append(t1, t2, t3);
  rulesCard.append(twists);
  side.append(rulesCard);

  // 2. Live Composer / Committed Feedback Banner
  const traceCheck = selectedPath.length > 0 ? validateWordPath(game, selectedPath) : null;
  const banner = el('div', 'panel composer-card');
  banner.id = 'status-banner';

  if (traceCheck) {
    banner.classList.add(traceCheck.ok ? (traceCheck.echo.triggered ? 'banner-echo' : 'banner-good') : 'banner-warn');
    const topLine = el('div', 'composer-top');
    const letterTiles = el('div', 'trace-word');
    traceCheck.word.split('').forEach((ch) => letterTiles.append(el('span', 'trace-char', ch)));
    const clearBtn = el('button', 'mini-clear-btn', 'Clear [Esc]');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', actions.clearTrace);
    topLine.append(letterTiles, clearBtn);
    banner.append(topLine, el('div', 'banner-msg', traceCheck.reason));
  } else if (activeHint) {
    banner.classList.add(activeHint.found ? 'banner-echo' : 'banner-warn');
    const row = el('div', 'banner-line');
    row.append(el('span', 'banner-pill', 'COMPASS'), el('span', 'banner-msg', activeHint.message));
    banner.append(row);
  } else {
    const b = game.statusBanner;
    banner.classList.add(
      b.tone === 'echo' ? 'banner-echo' : b.tone === 'good' ? 'banner-good' : 'banner-info',
    );
    const row = el('div', 'banner-line');
    row.append(el('span', 'banner-pill', b.badge), el('span', 'banner-msg', b.text));
    banner.append(row);
  }
  side.append(banner);

  // 3. Voyage Log (state-exact word history matching HUD SCORE)
  const logCard = el('div', 'panel log-card');
  const logHead = el('div', 'card-head');
  logHead.append(
    el('span', '', 'VOYAGE LOG'),
    el('span', 'log-meta', `${game.echoCount} Echo${game.echoCount === 1 ? '' : 's'} · ${game.reefsShatteredCount} Reefs Shattered`),
  );
  logCard.append(logHead);

  const logList = el('div', 'log-list');
  logList.id = 'voyage-log';
  if (game.log.length === 0) {
    logList.append(el('div', 'log-empty', 'No beams cast yet — trace from ⚓ Harbor to light your first cape.'));
  } else {
    game.log.forEach((entry) => {
      const row = el('div', `log-row${entry.echoMult > 1 ? ' log-row-echo' : ''}`);
      row.dataset.points = String(entry.points);
      row.dataset.word = entry.word;

      const left = el('div', 'log-left');
      left.append(el('span', 'log-step', `#${entry.step}`), el('strong', 'log-word', entry.word));

      const tagsWrap = el('div', 'log-tags');
      if (entry.newlyLitLighthouses.length > 0) tagsWrap.append(el('span', 'mini-tag tag-lh', '🗼 LH'));
      if (entry.anchorBonus > 0) tagsWrap.append(el('span', 'mini-tag tag-anc', '◎ +40'));
      if (entry.echoMult > 1) tagsWrap.append(el('span', 'mini-tag tag-echo', entry.echoMatchWord ? `✦ ECHO ${entry.echoMatchWord}` : '✦ 6+ ECHO'));
      if (entry.beaconMult > 1) tagsWrap.append(el('span', 'mini-tag tag-bcn', '◆ ×2'));
      if (entry.reefsShattered.length > 0) tagsWrap.append(el('span', 'mini-tag tag-reef', `❄ ×${entry.reefsShattered.length}`));

      const pts = el('strong', 'log-pts', `+${entry.points}`);
      row.append(left, tagsWrap, pts);
      logList.append(row);
    });
  }
  logCard.append(logList);
  side.append(logCard);

  // 4. Tactical Controls Dock
  const controls = el('div', 'controls-dock');
  const castBtn = el('button', 'btn-cast', 'CAST BEAM [Enter]');
  castBtn.type = 'button';
  castBtn.id = 'btn-cast';
  castBtn.disabled = !traceCheck?.ok;
  castBtn.addEventListener('click', actions.commitTrace);

  const undoBtn = el('button', 'btn-tool', '↶ Undo [Z]');
  undoBtn.type = 'button';
  undoBtn.id = 'btn-undo';
  undoBtn.disabled = game.log.length === 0;
  undoBtn.addEventListener('click', actions.undo);

  const hintBtn = el('button', 'btn-tool', '🧭 Compass [H]');
  hintBtn.type = 'button';
  hintBtn.id = 'btn-compass';
  hintBtn.addEventListener('click', actions.compassHint);

  const tideBtn = el('button', 'btn-tool', `🌊 Tide (${game.tideShiftsLeft})`);
  tideBtn.type = 'button';
  tideBtn.id = 'btn-tide';
  tideBtn.disabled = game.tideShiftsLeft <= 0;
  tideBtn.addEventListener('click', actions.tideShift);

  controls.append(castBtn, undoBtn, hintBtn, tideBtn);
  side.append(controls);

  grid.append(mapCard, side);
  return grid;
}

function renderChartsAndRulesView(uiState, actions) {
  const wrap = el('main', 'charts-layout');

  // Top section: 4 Campaign Charts + Daily Tide + Seeded Sea
  const topPanel = el('section', 'panel charts-top-panel');
  const head = el('div', 'card-head');
  head.append(
    el('span', '', 'NAUTICAL CAMPAIGN & MODES · CHOOSE A SEA CHART'),
    el('span', 'lex-badge', '37-HEX ARCHIPELAGO · OFFLINE'),
  );
  topPanel.append(head);

  const cards = el('div', 'chart-grid');
  CAMPAIGN_CHARTS.forEach((c) => {
    const isCurrent = uiState.game.mode === 'campaign' && uiState.game.chartId === c.id;
    const card = el('div', `chart-card${isCurrent ? ' chart-card-active' : ''}`);
    card.append(
      el('div', 'chart-num', `CHART 0${c.id} · ${c.maxMoves} MOVES`),
      el('h3', 'chart-name', c.name),
      el('p', 'chart-desc', c.subtitle),
    );
    const btn = el('button', 'btn-chart-go', isCurrent ? 'Resume Chart →' : 'Sail Chart →');
    btn.type = 'button';
    btn.addEventListener('click', () => actions.loadCampaign(c.id));
    card.append(btn);
    cards.append(card);
  });

  const dailyCard = el('div', 'chart-card chart-card-special');
  dailyCard.append(
    el('div', 'chart-num', 'DAILY TIDE · 2026-12-05'),
    el('h3', 'chart-name', 'Shared Daily Sea'),
    el('p', 'chart-desc', 'Deterministic daily 37-hex ocean seeded identically for every lightkeeper.'),
  );
  const dBtn = el('button', 'btn-chart-go', 'Sail Daily Tide →');
  dBtn.type = 'button';
  dBtn.addEventListener('click', actions.loadDaily);
  dailyCard.append(dBtn);
  cards.append(dailyCard);

  const seedCard = el('div', 'chart-card chart-card-special');
  seedCard.append(
    el('div', 'chart-num', 'SEEDED SEA · INFINITE'),
    el('h3', 'chart-name', 'Uncharted Waters'),
    el('p', 'chart-desc', 'Generate fresh randomized 37-hex islands with embedded anagram clusters.'),
  );
  const sBtn = el('button', 'btn-chart-go', 'Generate New Sea →');
  sBtn.type = 'button';
  sBtn.addEventListener('click', actions.loadSeeded);
  seedCard.append(sBtn);
  cards.append(seedCard);

  topPanel.append(cards);

  // Bottom section: 2 Huge High-Contrast Visual Rule Cards (crystal clear at 249x156!)
  const rulesRow = el('section', 'rules-showcase');

  const twistA = el('div', 'panel twist-banner-card');
  twistA.append(
    el('div', 'twist-big-kicker tag-gold', 'TWIST 1 · TIDAL ANCHOR CHAIN (◎ +40)'),
    el('h2', 'twist-big-title', 'Chain from your last lit hex to extend the beam'),
    el('p', 'twist-big-body', 'Every word starts on a lit gold hex. Start directly on the glowing ◎ Anchor (the final letter of your previous word) to bank +40 Anchor Bonus and stretch efficiently toward all 3 capes.'),
    el('div', 'twist-formula', '⚓ STAR (lights R)  →  ◎ REAP (starts on R, +40 ◎)'),
  );

  const twistB = el('div', 'panel twist-banner-card twist-banner-cyan');
  twistB.append(
    el('div', 'twist-big-kicker tag-cyan', 'TWIST 2 · ANAGRAM ECHO BURST (✦ ×2 SCORE + SHATTER ❄)'),
    el('h2', 'twist-big-title', 'Echo earlier letters to shatter frozen Storm Reefs'),
    el('p', 'twist-big-body', 'Play an exact anagram of any word already in your Voyage Log (STAR → RATS, REAP → PEAR) or trace a 6+ letter word to fire an ECHO BURST: ×2 word score plus +50 for every frozen ❄ Reef shattered!'),
    el('div', 'twist-formula formula-cyan', 'REAP  ⇄  PEAR  =  ✦ ECHO ×2  +  ❄ REEFS SHATTERED'),
  );

  rulesRow.append(twistA, twistB);
  wrap.append(topPanel, rulesRow);
  return wrap;
}

function renderVictoryView(uiState, actions) {
  const { game } = uiState;
  const wrap = el('main', 'victory-layout');

  // Left: Illuminated 37-Hex Archipelago with 3 beaming searchlight cones
  const mapPanel = el('section', 'panel map-panel');
  const mapTop = el('div', 'map-topbar');
  mapTop.append(
    el('span', 'map-title', `${game.chartName.toUpperCase()} · FULL LIGHT NETWORK`),
    el('span', 'map-legend', 'All 3 Capes Illuminated · Golden & Cyan Echo Beams'),
  );
  const svgWrap = el('div', 'svg-stage');
  svgWrap.append(buildHexBoardSvg(uiState, actions, false));
  mapPanel.append(mapTop, svgWrap);

  // Right: Harbor Illuminated Victory Folio
  const folioPanel = el('section', 'panel folio-panel');

  const rankTitle = game.movesUsed <= 5 && game.echoCount >= 2
    ? 'MASTER LIGHTKEEPER'
    : game.movesUsed <= 6
      ? 'HARBOR NAVIGATOR'
      : 'CAPE KEEPER';

  const hero = el('div', 'victory-hero');
  const badge = el('div', 'victory-seal', '3 / 3');
  const hTitles = el('div', 'victory-titles');
  hTitles.append(
    el('div', 'victory-kicker', 'HARBOR ILLUMINATED · VOYAGE COMPLETE'),
    el('h2', 'victory-rank', rankTitle),
    el('p', 'victory-sub', `${game.chartName} completed in ${game.movesUsed} of ${game.maxMoves} moves.`),
  );
  hero.append(hTitles, badge);
  folioPanel.append(hero);

  const metrics = el('div', 'victory-metrics');
  const metricPairs = [
    ['FINAL SCORE', String(game.finalScore)],
    ['CAPES LIT', `${game.litLighthouses} / 3`],
    ['ECHO BURSTS', String(game.echoCount)],
    ['UNUSED BONUS', `+${game.unusedMovesBonus}`],
  ];
  metricPairs.forEach(([k, v]) => {
    const box = el('div', 'v-metric');
    box.append(el('span', 'v-metric-lbl', k), el('strong', 'v-metric-val', v));
    metrics.append(box);
  });
  folioPanel.append(metrics);

  const folioHead = el('div', 'card-head', 'COMPLETE VOYAGE SCORE BREAKDOWN');
  folioPanel.append(folioHead);

  const logList = el('div', 'log-list victory-log-list');
  logList.id = 'voyage-log';
  game.log.forEach((entry) => {
    const row = el('div', `log-row${entry.echoMult > 1 ? ' log-row-echo' : ''}`);
    row.dataset.points = String(entry.points);
    row.dataset.word = entry.word;

    const left = el('div', 'log-left');
    left.append(el('span', 'log-step', `#${entry.step}`), el('strong', 'log-word', entry.word));

    const tags = el('div', 'log-tags');
    if (entry.newlyLitLighthouses.length > 0) tags.append(el('span', 'mini-tag tag-lh', '🗼 LH'));
    if (entry.anchorBonus > 0) tags.append(el('span', 'mini-tag tag-anc', '◎ +40'));
    if (entry.echoMult > 1) tags.append(el('span', 'mini-tag tag-echo', entry.echoMatchWord ? `✦ ECHO ${entry.echoMatchWord}` : '✦ 6+ ECHO'));
    if (entry.beaconMult > 1) tags.append(el('span', 'mini-tag tag-bcn', '◆ ×2'));
    if (entry.reefsShattered.length > 0) tags.append(el('span', 'mini-tag tag-reef', `❄ ×${entry.reefsShattered.length}`));

    row.append(left, tags, el('strong', 'log-pts', `+${entry.points}`));
    logList.append(row);
  });

  if (game.unusedMovesBonus > 0) {
    const bonusRow = el('div', 'log-row log-row-bonus');
    bonusRow.dataset.points = String(game.unusedMovesBonus);
    bonusRow.append(
      el('div', 'log-left', `${game.maxMoves - game.movesUsed} Unused Moves Reserve (×100)`),
      el('div', 'log-tags'),
      el('strong', 'log-pts', `+${game.unusedMovesBonus}`),
    );
    logList.append(bonusRow);
  }
  folioPanel.append(logList);

  const actionsRow = el('div', 'victory-actions');
  const nextId = game.mode === 'campaign' && game.chartId < 4 ? game.chartId + 1 : 2;
  const nextBtn = el('button', 'btn-cast', `SAIL CHART ${nextId} →`);
  nextBtn.type = 'button';
  nextBtn.id = 'btn-next-chart';
  nextBtn.addEventListener('click', () => actions.loadCampaign(nextId));

  const dailyBtn = el('button', 'btn-tool', 'Daily Tide');
  dailyBtn.type = 'button';
  dailyBtn.addEventListener('click', actions.loadDaily);

  const replayBtn = el('button', 'btn-tool', 'Replay Chart');
  replayBtn.type = 'button';
  replayBtn.addEventListener('click', actions.replay);

  actionsRow.append(nextBtn, dailyBtn, replayBtn);
  folioPanel.append(actionsRow);

  wrap.append(mapPanel, folioPanel);
  return wrap;
}

/** Render the active LIGHTKEEPER screen into `root`. */
export function renderHarborApp(root, uiState, actions) {
  root.replaceChildren();
  root.append(renderMasthead(uiState, actions));
  if (uiState.screen === 'charts') {
    root.append(renderChartsAndRulesView(uiState, actions));
  } else if (uiState.screen === 'victory' || uiState.game.victory) {
    root.append(renderVictoryView(uiState, actions));
  } else {
    root.append(renderPlayView(uiState, actions));
  }
}
