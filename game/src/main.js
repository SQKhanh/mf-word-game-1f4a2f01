// Application controller, click/drag/keyboard tracing, and view state for LIGHTKEEPER.

import { areHexesAdjacent, getHexNeighbors } from './hex-grid.js';
import { applyTideShift, commitWordPath, computeCompassHint, undoLastMove, validateWordPath } from './echo-engine.js';
import { buildChartState, buildDailyTideChart, buildSeededChart, buildShotScene, CAMPAIGN_CHARTS } from './harbor-puzzles.js';
import { renderHarborApp } from './harbor-render.js';
import { createSoundFx } from './sound-fx.js';

const rootEl = document.getElementById('app');
const sfx = createSoundFx();

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed') ?? '1');
const initialSeed = Number.isInteger(seedParam) && seedParam > 0 ? seedParam : 1;

const initialScene = shotParam
  ? buildShotScene(shotParam, initialSeed)
  : { screen: 'play', game: buildChartState(CAMPAIGN_CHARTS[0]) };

const uiState = {
  screen: initialScene.screen,
  game: initialScene.game,
  selectedPath: [],
  activeHint: null,
  muted: false,
  seededCounter: 101,
};

function render() {
  renderHarborApp(rootEl, uiState, actions);
}

const actions = {
  loadCampaign(chartId) {
    sfx.playHexPick(1);
    const def = CAMPAIGN_CHARTS.find((c) => c.id === chartId) ?? CAMPAIGN_CHARTS[0];
    uiState.game = buildChartState(def);
    uiState.screen = 'play';
    uiState.selectedPath = [];
    uiState.activeHint = null;
    render();
  },

  loadDaily() {
    sfx.playHexPick(2);
    uiState.game = buildDailyTideChart('2026-12-05');
    uiState.screen = 'play';
    uiState.selectedPath = [];
    uiState.activeHint = null;
    render();
  },

  loadSeeded() {
    sfx.playHexPick(3);
    uiState.seededCounter += 7;
    uiState.game = buildSeededChart(uiState.seededCounter);
    uiState.screen = 'play';
    uiState.selectedPath = [];
    uiState.activeHint = null;
    render();
  },

  replay() {
    if (uiState.game.mode === 'daily') actions.loadDaily();
    else if (uiState.game.mode === 'seeded') {
      uiState.game = buildSeededChart(uiState.game.chartId);
      uiState.screen = 'play';
      uiState.selectedPath = [];
      uiState.activeHint = null;
      render();
    } else {
      actions.loadCampaign(uiState.game.chartId);
    }
  },

  toggleChartsScreen() {
    sfx.playHexPick(0);
    if (uiState.screen === 'charts') {
      uiState.screen = uiState.game.victory ? 'victory' : 'play';
    } else {
      uiState.screen = 'charts';
    }
    render();
  },

  toggleMute() {
    uiState.muted = !uiState.muted;
    sfx.setMuted(uiState.muted);
    render();
  },

  startTraceAt(hexKey) {
    const hex = uiState.game.hexes.get(hexKey);
    if (!hex || (hex.role === 'reef' && !hex.cracked)) {
      sfx.playInvalid();
      return;
    }

    const cur = uiState.selectedPath;
    if (cur.length === 0) {
      if (!hex.lit) {
        sfx.playInvalid();
        uiState.game.statusBanner = {
          tone: 'warn',
          badge: 'ORIGIN',
          text: 'Every word beam must begin on a lit gold hex (or your ◎ Anchor).',
        };
        render();
        return;
      }
      sfx.playHexPick(0);
      uiState.selectedPath = [hexKey];
      uiState.activeHint = null;
      render();
      return;
    }

    // Clicking last hex pops it; clicking an earlier hex truncates back to it; clicking adjacent extends
    const existingIdx = cur.indexOf(hexKey);
    if (existingIdx === cur.length - 1) {
      uiState.selectedPath = cur.slice(0, -1);
      render();
      return;
    }
    if (existingIdx >= 0) {
      uiState.selectedPath = cur.slice(0, existingIdx + 1);
      render();
      return;
    }

    const tail = cur[cur.length - 1];
    if (areHexesAdjacent(tail, hexKey) && cur.length < 8) {
      sfx.playHexPick(cur.length);
      uiState.selectedPath = [...cur, hexKey];
      render();
    } else if (hex.lit) {
      sfx.playHexPick(0);
      uiState.selectedPath = [hexKey];
      render();
    }
  },

  extendTraceTo(hexKey) {
    const cur = uiState.selectedPath;
    if (cur.length === 0 || cur.length >= 8) return;
    const hex = uiState.game.hexes.get(hexKey);
    if (!hex || (hex.role === 'reef' && !hex.cracked)) return;

    if (cur.length >= 2 && cur[cur.length - 2] === hexKey) {
      uiState.selectedPath = cur.slice(0, -1);
      render();
      return;
    }
    if (cur.includes(hexKey)) return;

    const tail = cur[cur.length - 1];
    if (areHexesAdjacent(tail, hexKey)) {
      sfx.playHexPick(cur.length);
      uiState.selectedPath = [...cur, hexKey];
      render();
    }
  },

  clearTrace() {
    uiState.selectedPath = [];
    render();
  },

  commitTrace() {
    if (uiState.selectedPath.length === 0 || uiState.game.victory) return;
    const entry = commitWordPath(uiState.game, uiState.selectedPath);
    if (!entry) {
      sfx.playInvalid();
      return;
    }
    uiState.selectedPath = [];
    uiState.activeHint = null;
    if (uiState.game.victory) {
      sfx.playVictory();
      uiState.screen = 'victory';
    } else if (entry.echoMult > 1) {
      sfx.playEchoBurst();
    } else {
      sfx.playBeamCast();
    }
    render();
  },

  undo() {
    if (undoLastMove(uiState.game)) {
      sfx.playHexPick(0);
      uiState.selectedPath = [];
      uiState.activeHint = null;
      uiState.screen = 'play';
      render();
    }
  },

  compassHint() {
    const hint = computeCompassHint(uiState.game);
    uiState.activeHint = hint;
    if (hint.found) {
      sfx.playHexPick(2);
      uiState.game.score = Math.max(0, uiState.game.score - 25);
    } else {
      sfx.playInvalid();
    }
    render();
  },

  tideShift() {
    if (applyTideShift(uiState.game)) {
      sfx.playBeamCast();
      uiState.selectedPath = [];
      uiState.activeHint = null;
      render();
    }
  },
};

window.addEventListener('keydown', (ev) => {
  if (uiState.screen === 'charts') {
    if (ev.key === 'Escape') actions.toggleChartsScreen();
    return;
  }
  if (ev.key === 'Escape') {
    actions.clearTrace();
  } else if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    actions.commitTrace();
  } else if (ev.key === 'Backspace') {
    ev.preventDefault();
    uiState.selectedPath = uiState.selectedPath.slice(0, -1);
    render();
  } else if (ev.key === 'z' || ev.key === 'Z') {
    actions.undo();
  } else if (ev.key === 'h' || ev.key === 'H') {
    actions.compassHint();
  } else if (/^[a-zA-Z]$/.test(ev.key) && uiState.screen === 'play' && !uiState.game.victory) {
    const ch = ev.key.toUpperCase();
    const cur = uiState.selectedPath;
    if (cur.length === 0) {
      const anchor = uiState.game.hexes.get(uiState.game.anchorKey);
      if (anchor?.letter === ch) {
        actions.startTraceAt(anchor.key);
        return;
      }
      const litMatch = [...uiState.game.hexes.values()].find((h) => h.lit && h.letter === ch);
      if (litMatch) actions.startTraceAt(litMatch.key);
    } else if (cur.length < 8) {
      const tail = uiState.game.hexes.get(cur[cur.length - 1]);
      for (const nk of getHexNeighbors(tail.q, tail.r)) {
        if (cur.includes(nk)) continue;
        const nh = uiState.game.hexes.get(nk);
        if (nh && !(nh.role === 'reef' && !nh.cracked) && nh.letter === ch) {
          actions.extendTraceTo(nk);
          break;
        }
      }
    }
  }
});

render();
window.__LIGHTKEEPER_READY__ = true;
