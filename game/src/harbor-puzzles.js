// Handcrafted 37-hex Campaign Sea Charts, Daily Tide, Seeded Seas, and state-exact Shot Scenes.

import { generateHexRing, hexKey } from './hex-grid.js';
import { commitWordPath, computeCompassHint } from './echo-engine.js';

/** Mulberry32 deterministic PRNG for Daily Tide and Seeded Sea generation. */
export function createSeededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4 handcrafted Campaign Sea Charts (37 hexes each, radius = 3).
// Every chart embeds rich anagram clusters, 3 Lighthouses, 5 Storm Reefs, and 2 x2 Beacons.
export const CAMPAIGN_CHARTS = [
  {
    id: 1,
    mode: 'campaign',
    name: 'Starlight Strait',
    subtitle: 'Chain STAR → REAP → PEAR (Echo!) → RATS to shatter northern reefs',
    maxMoves: 8,
    harbor: [0, 3, 'S'],
    lighthouses: [
      [-3, 3, 'R'],
      [0, -3, 'R'],
      [3, -3, 'S'],
    ],
    reefs: [
      [1, -3, 'A'],
      [-1, -2, 'O'],
      [-2, -1, 'C'],
      [2, 0, 'K'],
      [1, 2, 'L'],
    ],
    beacons: [
      [2, -3, 'T'],
      [-2, 1, 'W'],
    ],
    letters: {
      '-1,3': 'T', '-2,3': 'A',
      '-2,2': 'E', '-1,1': 'A', '0,0': 'P',
      '0,-1': 'E', '0,-2': 'A',
      '1,3': 'E', '2,3': 'A', '3,2': 'L',
      '-3,2': 'I', '-3,1': 'D', '-3,0': 'N',
      '-2,0': 'T', '-1,0': 'S', '1,0': 'M',
      '1,-1': 'I', '2,-1': 'N', '3,-1': 'D',
      '3,-2': 'E', '2,-2': 'R', '-1,-1': 'L',
      '-1,-3': 'T', '-2,-2': 'E', '0,1': 'O',
      '0,2': 'N', '1,1': 'R', '2,1': 'E',
      '2,2': 'T', '-1,2': 'L',
    },
  },
  {
    id: 2,
    mode: 'campaign',
    name: "Siren's Iceberg",
    subtitle: 'Cast STOP → POTS or SPOT echoes to melt eastern channel reefs',
    maxMoves: 8,
    harbor: [-3, 3, 'S'],
    lighthouses: [
      [0, -3, 'P'],
      [3, -3, 'S'],
      [3, 0, 'T'],
    ],
    reefs: [
      [1, -3, 'T'],
      [2, -2, 'O'],
      [0, 1, 'C'],
      [-2, 0, 'K'],
      [1, 1, 'R'],
    ],
    beacons: [
      [-1, 0, 'O'],
      [2, -3, 'O'],
    ],
    letters: {
      '-2,3': 'T', '-1,3': 'O', '0,3': 'P',
      '1,2': 'S', '2,1': 'A', '2,2': 'L',
      '-3,2': 'A', '-3,1': 'I', '-3,0': 'L',
      '-2,2': 'E', '-1,2': 'R', '0,2': 'N',
      '-2,1': 'P', '-1,1': 'T', '1,0': 'P',
      '2,0': 'S', '0,0': 'T', '0,-1': 'O',
      '0,-2': 'T', '-1,-1': 'S', '-1,-2': 'P',
      '-1,-3': 'S', '-2,-1': 'A', '-2,-2': 'R',
      '1,-1': 'O', '1,-2': 'P', '2,-1': 'O',
      '3,-2': 'E', '3,-1': 'A', '1,3': 'D',
    },
  },
  {
    id: 3,
    mode: 'campaign',
    name: 'Twin-Beacon Atoll',
    subtitle: 'Weave SHORE / HORSE or TIDE / DIET across central multiplier beacons',
    maxMoves: 8,
    harbor: [0, 3, 'T'],
    lighthouses: [
      [-3, 0, 'E'],
      [0, -3, 'E'],
      [3, 0, 'S'],
    ],
    reefs: [
      [-1, -2, 'H'],
      [1, -2, 'R'],
      [0, -1, 'S'],
      [-2, 1, 'M'],
      [2, 1, 'N'],
    ],
    beacons: [
      [-1, 1, 'D'],
      [1, 0, 'O'],
    ],
    letters: {
      '-1,3': 'I', '-2,3': 'D', '-3,3': 'E',
      '-3,2': 'T', '-3,1': 'I', '-2,2': 'E',
      '0,2': 'I', '0,1': 'D', '0,0': 'E',
      '-1,2': 'S', '1,2': 'H', '2,2': 'O',
      '3,1': 'R', '3,2': 'E', '1,1': 'R',
      '2,0': 'E', '-1,0': 'I', '-2,0': 'T',
      '-2,-1': 'D', '-1,-1': 'E', '1,-1': 'O',
      '2,-1': 'H', '3,-1': 'S', '3,-2': 'E',
      '3,-3': 'A', '2,-2': 'S', '2,-3': 'L',
      '1,-3': 'R', '0,-2': 'T', '-1,-3': 'S',
      '-2,-2': 'A', '1,3': 'N',
    },
  },
  {
    id: 4,
    mode: 'campaign',
    name: 'Tempest Spire',
    subtitle: 'Master 6+ letter streams or CRATE/TRACE/CATER echoes to pierce reefs',
    maxMoves: 8,
    harbor: [-3, 0, 'C'],
    lighthouses: [
      [3, -3, 'E'],
      [3, 0, 'R'],
      [0, 3, 'S'],
    ],
    reefs: [
      [2, -2, 'A'],
      [1, 0, 'T'],
      [0, 2, 'E'],
      [-1, -1, 'M'],
      [1, 2, 'N'],
    ],
    beacons: [
      [0, 0, 'A'],
      [2, -1, 'R'],
    ],
    letters: {
      '-2,0': 'R', '-1,0': 'A', '2,0': 'E',
      '-2,1': 'A', '-1,1': 'T', '0,1': 'E',
      '-3,1': 'R', '-3,2': 'E', '-3,3': 'A',
      '-2,3': 'P', '-1,3': 'S', '1,3': 'T',
      '-2,2': 'T', '1,1': 'C', '2,1': 'A',
      '2,2': 'T', '3,1': 'S', '3,2': 'E',
      '-1,2': 'R', '-2,-1': 'T', '-1,-2': 'R',
      '0,-1': 'T', '0,-2': 'E', '0,-3': 'S',
      '1,-1': 'C', '1,-2': 'T', '1,-3': 'A',
      '2,-3': 'R', '3,-2': 'T', '3,-1': 'S',
      '-1,-3': 'A', '-2,-2': 'E',
    },
  },
];

const LETTER_BAG = 'EEEEAAAIIIOOORRRTTTSSSNLNLDLCMPBGFHWYKV';

/** Instantiate a live playable game state from a chart definition. */
export function buildChartState(chartDef) {
  const hexes = new Map();
  const [hq, hr, hLetter] = chartDef.harbor;
  const harborKey = hexKey(hq, hr);

  const lhMap = new Map(chartDef.lighthouses.map(([q, r, ch]) => [hexKey(q, r), ch]));
  const reefMap = new Map(chartDef.reefs.map(([q, r, ch]) => [hexKey(q, r), ch]));
  const beaconMap = new Map(chartDef.beacons.map(([q, r, ch]) => [hexKey(q, r), ch]));

  const rng = createSeededRng((chartDef.id ?? 7) * 919);

  for (const { q, r, key } of generateHexRing()) {
    let role = 'land';
    let letter = chartDef.letters[key] ?? LETTER_BAG[Math.floor(rng() * LETTER_BAG.length)];
    let lit = false;

    if (key === harborKey) {
      role = 'harbor';
      letter = hLetter;
      lit = true;
    } else if (lhMap.has(key)) {
      role = 'lighthouse';
      letter = lhMap.get(key);
    } else if (reefMap.has(key)) {
      role = 'reef';
      letter = reefMap.get(key);
    } else if (beaconMap.has(key)) {
      role = 'beacon';
      letter = beaconMap.get(key);
    }

    hexes.set(key, {
      q,
      r,
      key,
      letter,
      role,
      lit,
      cracked: false,
      beaconClaimed: false,
      lighthouseLit: false,
    });
  }

  return {
    chartId: chartDef.id,
    chartName: chartDef.name,
    chartSubtitle: chartDef.subtitle,
    mode: chartDef.mode ?? 'campaign',
    maxMoves: chartDef.maxMoves ?? 8,
    movesUsed: 0,
    score: 0,
    unusedMovesBonus: 0,
    finalScore: 0,
    litLighthouses: 0,
    echoCount: 0,
    reefsShatteredCount: 0,
    tideShiftsLeft: 1,
    harborKey,
    anchorKey: harborKey,
    hexes,
    playedWords: [],
    log: [],
    lastEchoBurst: null,
    victory: false,
    statusBanner: {
      tone: 'info',
      badge: 'HARBOR LIT',
      text: `Trace 3–8 connected letters from ⚓ "${hLetter}" to light all 3 capes within ${chartDef.maxMoves ?? 8} moves.`,
    },
  };
}

/** Build a deterministic procedural Sea Chart from a numeric seed (used for Daily Tide & Seeded Sea). */
export function buildSeededChart(seedValue, opts = {}) {
  const rng = createSeededRng(seedValue);
  const template = CAMPAIGN_CHARTS[Math.floor(rng() * CAMPAIGN_CHARTS.length)];
  const keys = Object.keys(template.letters);

  for (let attempt = 0; attempt < 25; attempt++) {
    const pool = [...Object.values(template.letters)];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const newLetters = {};
    keys.forEach((k, idx) => {
      newLetters[k] = pool[idx];
    });
    const candidate = buildChartState({
      ...template,
      id: opts.id ?? seedValue,
      mode: opts.mode ?? 'seeded',
      name: opts.name ?? `Seeded Sea #${seedValue}`,
      subtitle: opts.subtitle ?? 'Procedural 37-hex archipelago with embedded anagram clusters',
      letters: newLetters,
    });
    if (computeCompassHint(candidate).found) return candidate;
  }

  return buildChartState({
    ...template,
    id: opts.id ?? seedValue,
    mode: opts.mode ?? 'seeded',
    name: opts.name ?? `Seeded Sea #${seedValue}`,
    subtitle: opts.subtitle ?? 'Procedural 37-hex archipelago with embedded anagram clusters',
  });
}

/** Load today's deterministic Daily Tide chart. */
export function buildDailyTideChart(dateStr = '2026-12-05') {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return buildSeededChart(hash >>> 0, {
    id: 99,
    mode: 'daily',
    name: `Daily Tide · ${dateStr}`,
    subtitle: 'Shared daily midnight sea chart — cast echoes & light all 3 capes',
  });
}

/** Stage any of the 4 state-exact screenshot scenes (?shot=cover|echo|charts|victory). */
export function buildShotScene(shotName, seed = 1) {
  const chartDef = CAMPAIGN_CHARTS[(Math.max(1, seed) - 1) % CAMPAIGN_CHARTS.length];
  const game = buildChartState(chartDef);

  if (shotName === 'charts') {
    return { screen: 'charts', game };
  }

  // Move 1: STAR (0,3 -> -1,3 -> -2,3 -> -3,3) lights Lighthouse #1
  commitWordPath(game, ['0,3', '-1,3', '-2,3', '-3,3']);
  // Move 2: REAP (-3,3 -> -2,2 -> -1,1 -> 0,0) chains from Anchor (+40)
  commitWordPath(game, ['-3,3', '-2,2', '-1,1', '0,0']);

  if (shotName === 'cover') {
    return { screen: 'play', game };
  }

  // Move 3: PEAR (0,0 -> 0,-1 -> 0,-2 -> 0,-3) triggers Anagram Echo Burst of REAP!
  commitWordPath(game, ['0,0', '0,-1', '0,-2', '0,-3']);
  if (shotName === 'echo') {
    return { screen: 'play', game };
  }

  // Move 4: RATS (0,-3 -> 1,-3 -> 2,-3 -> 3,-3) triggers Anagram Echo of STAR + Beacon x2 + Lighthouse #3 -> Victory!
  commitWordPath(game, ['0,-3', '1,-3', '2,-3', '3,-3']);
  return { screen: game.victory ? 'victory' : 'play', game };
}
