// Tidal Anchor word-chain validation, Anagram Echo Burst shockwaves, scoring, and 1-step Compass Hint.

import { areHexesAdjacent, getHexNeighbors, hexDistance } from './hex-grid.js';
import { isValidWord, letterSignature } from './lexicon.js';

export const BASE_WORD_POINTS = {
  3: 60,
  4: 100,
  5: 150,
  6: 220,
  7: 300,
  8: 400,
};

/** Detect whether `word` triggers an Anagram Echo Burst or 6+ Letter Resonance. */
export function detectEchoBurst(state, word) {
  const upper = word.toUpperCase();
  const sig = letterSignature(upper);
  const matched = state.log.find((entry) => entry.signature === sig);
  if (matched) {
    return {
      triggered: true,
      kind: 'ANAGRAM',
      matchedWord: matched.word,
      label: `Anagram Echo of "${matched.word}"`,
    };
  }
  if (upper.length >= 6) {
    return {
      triggered: true,
      kind: 'LONG_WORD',
      matchedWord: null,
      label: `${upper.length}-Letter Resonance Burst`,
    };
  }
  return { triggered: false, kind: null, matchedWord: null, label: null };
}

/** Validate a traced path of hex keys against Lightkeeper's rules and lexicon. */
export function validateWordPath(state, pathKeys) {
  if (!Array.isArray(pathKeys) || pathKeys.length === 0) {
    return { ok: false, code: 'EMPTY', word: '', reason: 'Click or drag across 3–8 connected tiles starting from a lit gold tile.' };
  }

  const word = pathKeys.map((k) => state.hexes.get(k)?.letter ?? '').join('');

  if (new Set(pathKeys).size !== pathKeys.length) {
    return { ok: false, code: 'REPEAT_HEX', word, reason: 'Each hex tile can only be visited once per word.' };
  }

  for (let i = 0; i < pathKeys.length; i++) {
    const hex = state.hexes.get(pathKeys[i]);
    if (!hex) return { ok: false, code: 'OUT_OF_BOUNDS', word, reason: 'Tile outside sea chart.' };
    if (hex.role === 'reef' && !hex.cracked) {
      return { ok: false, code: 'REEF_BLOCKED', word, reason: `Storm Reef "${hex.letter}" is frozen — shatter it with an Anagram Echo Burst!` };
    }
    if (i > 0 && !areHexesAdjacent(pathKeys[i - 1], pathKeys[i])) {
      return { ok: false, code: 'NOT_ADJACENT', word, reason: 'Every letter in your word must connect to an adjacent hex.' };
    }
  }

  const firstHex = state.hexes.get(pathKeys[0]);
  if (!firstHex?.lit) {
    return { ok: false, code: 'UNLIT_ORIGIN', word, reason: 'Every beam must start from an already-lit gold tile (or your ◎ Anchor).' };
  }

  if (pathKeys.length < 3 || pathKeys.length > 8) {
    return { ok: false, code: 'LENGTH', word, reason: `Keep tracing — words must be 3 to 8 letters (currently ${pathKeys.length}).` };
  }

  if (state.playedWords.includes(word)) {
    return { ok: false, code: 'DUPLICATE_WORD', word, reason: `"${word}" was already cast on this sea chart.` };
  }

  if (!isValidWord(word)) {
    return { ok: false, code: 'UNKNOWN_WORD', word, reason: `"${word}" is not in the maritime lexicon.` };
  }

  const isAnchorChain = state.log.length > 0 && pathKeys[0] === state.anchorKey;
  const echo = detectEchoBurst(state, word);
  const beaconCount = pathKeys.filter((k) => {
    const h = state.hexes.get(k);
    return h?.role === 'beacon' && !h.beaconClaimed;
  }).length;

  return {
    ok: true,
    code: 'VALID',
    word,
    isAnchorChain,
    echo,
    hasBeacon: beaconCount > 0,
    reason: echo.triggered
      ? `Ready: "${word}" triggers ${echo.label} (×2 score + shatters adjacent Storm Reefs!)`
      : `Ready: "${word}"${isAnchorChain ? ' from ◎ Anchor (+40)' : ''}`,
  };
}

/** Commit a validated word path onto `state`, updating lit hexes, reefs, beacons, lighthouses, and score. */
export function commitWordPath(state, pathKeys) {
  if (state.victory || state.movesUsed >= state.maxMoves) return null;
  const check = validateWordPath(state, pathKeys);
  if (!check.ok) return null;

  const snapshot = {
    score: state.score,
    movesUsed: state.movesUsed,
    anchorKey: state.anchorKey,
    playedWords: [...state.playedWords],
    litLighthouses: state.litLighthouses,
    echoCount: state.echoCount,
    reefsShatteredCount: state.reefsShatteredCount,
    lastEchoBurst: state.lastEchoBurst,
    statusBanner: state.statusBanner,
    victory: state.victory,
    unusedMovesBonus: state.unusedMovesBonus,
    finalScore: state.finalScore,
    hexSnapshot: [...state.hexes.entries()].map(([k, h]) => [k, { ...h }]),
  };

  const word = check.word;
  const basePts = BASE_WORD_POINTS[word.length] ?? 100;
  const anchorBonus = check.isAnchorChain ? 40 : 0;

  let beaconMult = 1;
  const newlyLitLighthouses = [];
  for (const k of pathKeys) {
    const h = state.hexes.get(k);
    h.lit = true;
    if (h.role === 'beacon' && !h.beaconClaimed) {
      h.beaconClaimed = true;
      beaconMult = 2;
    }
    if (h.role === 'lighthouse' && !h.lighthouseLit) {
      h.lighthouseLit = true;
      newlyLitLighthouses.push(k);
    }
  }

  const reefsShattered = [];
  const echoRingKeys = [];
  if (check.echo.triggered) {
    const neighborSet = new Set();
    for (const k of pathKeys) {
      const h = state.hexes.get(k);
      for (const nk of getHexNeighbors(h.q, h.r)) {
        neighborSet.add(nk);
      }
    }
    for (const nk of neighborSet) {
      echoRingKeys.push(nk);
      const nh = state.hexes.get(nk);
      if (nh && nh.role === 'reef' && !nh.cracked) {
        nh.cracked = true;
        nh.lit = true;
        reefsShattered.push(nk);
      }
    }
    state.echoCount += 1;
  }

  const echoMult = check.echo.triggered ? 2 : 1;
  const reefBonus = reefsShattered.length * 50;
  const lighthouseBonus = newlyLitLighthouses.length * 150;
  const points = (basePts + anchorBonus) * beaconMult * echoMult + reefBonus + lighthouseBonus;

  state.score += points;
  state.movesUsed += 1;
  state.playedWords.push(word);
  state.anchorKey = pathKeys[pathKeys.length - 1];
  state.litLighthouses += newlyLitLighthouses.length;
  state.reefsShatteredCount += reefsShattered.length;

  const entry = {
    step: state.movesUsed,
    word,
    signature: letterSignature(word),
    pathKeys: [...pathKeys],
    points,
    basePts,
    anchorBonus,
    beaconMult,
    echoMult,
    echoKind: check.echo.kind,
    echoMatchWord: check.echo.matchedWord,
    reefsShattered,
    newlyLitLighthouses,
    snapshot,
  };
  state.log.push(entry);

  state.lastEchoBurst = check.echo.triggered
    ? {
        word,
        matchedWord: check.echo.matchedWord,
        kind: check.echo.kind,
        centerKeys: [...pathKeys],
        ringKeys: echoRingKeys,
        shatteredKeys: reefsShattered,
      }
    : null;

  if (state.litLighthouses >= 3) {
    state.victory = true;
    state.unusedMovesBonus = Math.max(0, state.maxMoves - state.movesUsed) * 100;
    state.finalScore = state.score + state.unusedMovesBonus;
  } else {
    state.finalScore = state.score;
  }

  const tags = [];
  if (check.echo.triggered) tags.push(check.echo.matchedWord ? `ECHO "${check.echo.matchedWord}" ×2` : '6+ ECHO ×2');
  if (reefsShattered.length > 0) tags.push(`${reefsShattered.length} Reef${reefsShattered.length > 1 ? 's' : ''} Shattered`);
  if (newlyLitLighthouses.length > 0) tags.push(`Lighthouse Lit (+150)`);
  if (beaconMult > 1) tags.push('Beacon ×2');
  if (anchorBonus > 0) tags.push('◎ Anchor +40');

  state.statusBanner = {
    tone: check.echo.triggered ? 'echo' : 'good',
    badge: check.echo.triggered ? '✦ ECHO BURST' : 'BEAM CAST',
    text: `"${word}" · +${points} pts${tags.length ? ` (${tags.join(' · ')})` : ''}`,
  };

  return entry;
}

/** Undo the most recent committed word, restoring exact board & score state. */
export function undoLastMove(state) {
  const last = state.log.pop();
  if (!last) return false;
  const snap = last.snapshot;
  state.score = snap.score;
  state.movesUsed = snap.movesUsed;
  state.anchorKey = snap.anchorKey;
  state.playedWords = snap.playedWords;
  state.litLighthouses = snap.litLighthouses;
  state.echoCount = snap.echoCount;
  state.reefsShatteredCount = snap.reefsShatteredCount;
  state.lastEchoBurst = snap.lastEchoBurst;
  state.victory = snap.victory;
  state.unusedMovesBonus = snap.unusedMovesBonus;
  state.finalScore = snap.finalScore;
  state.hexes = new Map(snap.hexSnapshot.map(([k, h]) => [k, { ...h }]));
  state.statusBanner = {
    tone: 'info',
    badge: 'UNDO',
    text: `Rewound "${last.word}" — sea chart restored to Move ${state.movesUsed}.`,
  };
  return true;
}

/**
 * Non-spoiling 1-step Compass Hint: finds a promising valid word from lit tiles
 * and returns ONLY the starting tile, first adjacent step, and a directional nudge.
 */
export function computeCompassHint(state) {
  const litKeys = [...state.hexes.values()].filter((h) => h.lit).map((h) => h.key);
  const unlitLighthouses = [...state.hexes.values()].filter((h) => h.role === 'lighthouse' && !h.lighthouseLit);
  let best = null;

  function dfs(path, word) {
    if (path.length >= 3) {
      if (!state.playedWords.includes(word) && isValidWord(word)) {
        const echo = detectEchoBurst(state, word);
        const hitsLH = path.some((k) => {
          const h = state.hexes.get(k);
          return h?.role === 'lighthouse' && !h.lighthouseLit;
        });
        let minDist = 99;
        for (const k of path) {
          const h = state.hexes.get(k);
          for (const lh of unlitLighthouses) {
            const d = hexDistance(h, lh);
            if (d < minDist) minDist = d;
          }
        }
        const priority = (hitsLH ? 200 : 0) + (echo.triggered ? 120 : 0) + (path[0] === state.anchorKey ? 30 : 0) - minDist * 15 + word.length * 4;
        if (!best || priority > best.priority) {
          best = {
            priority,
            startKey: path[0],
            nextKey: path[1],
            length: word.length,
            echoMatched: echo.matchedWord,
            hitsLH,
          };
        }
      }
    }
    if (path.length >= 5) return;

    const tail = state.hexes.get(path[path.length - 1]);
    for (const nk of getHexNeighbors(tail.q, tail.r)) {
      if (path.includes(nk)) continue;
      const nh = state.hexes.get(nk);
      if (!nh || (nh.role === 'reef' && !nh.cracked)) continue;
      dfs([...path, nk], word + nh.letter);
    }
  }

  for (const sk of litKeys) {
    const sh = state.hexes.get(sk);
    dfs([sk], sh.letter);
  }

  if (!best) {
    return {
      found: false,
      startKey: null,
      nextKey: null,
      message: 'No valid path from current lit tiles — try Tide Shift or Undo [Z].',
    };
  }

  const startLetter = state.hexes.get(best.startKey).letter;
  const nextLetter = state.hexes.get(best.nextKey).letter;
  const clue = best.echoMatched
    ? `Try a ${best.length}-letter anagram of "${best.echoMatched}" starting ${startLetter} → ${nextLetter}...`
    : best.hitsLH
      ? `Beacon sighted! Cast a ${best.length}-letter word starting ${startLetter} → ${nextLetter}...`
      : `Steer toward unlit cape with a ${best.length}-letter word from ${startLetter} → ${nextLetter}...`;

  return {
    found: true,
    startKey: best.startKey,
    nextKey: best.nextKey,
    message: clue,
  };
}

/** Shuffle unlit normal land hex letters using a balanced vowel/consonant bag (1 charge per chart). */
export function applyTideShift(state, rngFn = Math.random) {
  if (state.tideShiftsLeft <= 0 || state.victory) return false;
  const candidates = [...state.hexes.values()].filter(
    (h) => !h.lit && h.role === 'land',
  );
  if (candidates.length < 3) return false;

  const letters = candidates.map((h) => h.letter);
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(rngFn() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  candidates.forEach((h, idx) => {
    h.letter = letters[idx];
  });
  state.tideShiftsLeft -= 1;
  state.statusBanner = {
    tone: 'info',
    badge: 'TIDE SHIFT',
    text: `Shuffled ${candidates.length} unlit island letters — fresh bearings ready.`,
  };
  return true;
}
