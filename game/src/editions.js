// Curated 5-proof editions, deterministic Daily Press, and Seeded Edition generator.

import { CORE_WORDS } from './lexicon.js';
import { createBrassSlug } from './press-rules.js';
import { findPathWithTray, findShortestOverprintPath } from './solver.js';

/** Mulberry32 deterministic PRNG for seeded & daily editions. */
export function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CURATED_EDITIONS = [
  {
    number: 1,
    mode: 'edition',
    title: 'Morning Press',
    subtitle: 'Reversible brass slugs & Double-Ink word bridges',
    proofs: [
      {
        id: 'E1-P1',
        title: 'Proof I · First Impression',
        startWord: 'STONE',
        targetWord: 'FLAME',
        par: 3,
        // STONE -> STARE (RA flipped to AR @2) -> FLARE (FL @0) -> FLAME (EM flipped to ME @3)
        tray: ['RA', 'FL', 'EM', 'CH', 'SH', 'OR'],
      },
      {
        id: 'E1-P2',
        title: 'Proof II · Windward Sheet',
        startWord: 'CRANE',
        targetWord: 'DRIFT',
        par: 3,
        // CRANE -> CRAFT (TF flipped to FT @3) -> DRAFT (DR @0) -> DRIFT (IR flipped to RI @1)
        tray: ['TF', 'DR', 'IR', 'ES', 'OA', 'ST'],
      },
      {
        id: 'E1-P3',
        title: 'Proof III · Double-Ink Folio',
        startWord: 'BREAD',
        targetWord: 'BLINK',
        par: 4,
        // BREAD -> BREAK (KA flipped to AK @3) -> BRICK (IC @2) -> BLOCK (OL flipped to LO @1) -> BLINK (IN @2)
        tray: ['KA', 'IC', 'OL', 'IN', 'AR', 'OW', 'ST'],
      },
      {
        id: 'E1-P4',
        title: 'Proof IV · Ember & Light',
        startWord: 'SPARK',
        targetWord: 'SHINE',
        par: 3,
        // SPARK -> SHARK (HS flipped to SH @0) -> SHADE (DE @3) -> SHINE (NI flipped to IN @2)
        tray: ['HS', 'DE', 'NI', 'PE', 'LO', 'TR'],
      },
      {
        id: 'E1-P5',
        title: 'Proof V · Master Broadsheet',
        startWord: 'CLOUD',
        targetWord: 'BRUSH',
        par: 3,
        // CLOUD -> CLOTH (HT flipped to TH @3) -> BROTH (RB flipped to BR @0) -> BRUSH (US @2)
        tray: ['HT', 'RB', 'US', 'OK', 'AM', 'EL', 'ST'],
      },
    ],
  },
  {
    number: 2,
    mode: 'edition',
    title: 'Evening Folio',
    subtitle: 'Crisp cross-letter swaps & tight brass trays',
    proofs: [
      {
        id: 'E2-P1',
        title: 'Proof I · Loom & Thread',
        startWord: 'STEEL',
        targetWord: 'QUILT',
        par: 3,
        tray: ['LI', 'UQ', 'LT', 'WH', 'AL', 'RE'],
      },
      {
        id: 'E2-P2',
        title: 'Proof II · Harbour Watch',
        startWord: 'SHORE',
        targetWord: 'GRAIN',
        par: 3,
        tray: ['DA', 'GR', 'NI', 'SS', 'PL', 'TE'],
      },
      {
        id: 'E2-P3',
        title: 'Proof III · Winter Type',
        startWord: 'PRINT',
        targetWord: 'FROST',
        par: 3,
        tray: ['LF', 'RO', 'SO', 'OA', 'RA', 'CH'],
      },
      {
        id: 'E2-P4',
        title: 'Proof IV · Workshop Clamp',
        startWord: 'HEART',
        targetWord: 'CLAMP',
        par: 3,
        tray: ['TS', 'MP', 'LC', 'SW', 'CH', 'OR'],
      },
      {
        id: 'E2-P5',
        title: 'Proof V · Velvet Chime',
        startWord: 'VOICE',
        targetWord: 'SHAPE',
        par: 3,
        tray: ['LS', 'OP', 'AH', 'ID', 'GR', 'NT'],
      },
    ],
  },
  {
    number: 3,
    mode: 'edition',
    title: 'Collector Sheet',
    subtitle: 'Deep ink chains & deceptive brass decoys',
    proofs: [
      {
        id: 'E3-P1',
        title: 'Proof I · Glassworks',
        startWord: 'GLASS',
        targetWord: 'BLEND',
        par: 3,
        tray: ['RB', 'LE', 'DN', 'VE', 'WE', 'CH'],
      },
      {
        id: 'E3-P2',
        title: 'Proof II · Night Watch',
        startWord: 'CROWN',
        targetWord: 'BLINK',
        par: 3,
        tray: ['LB', 'CK', 'NI', 'OD', 'EN', 'AR'],
      },
      {
        id: 'E3-P3',
        title: 'Proof III · Steam & Wheel',
        startWord: 'DREAM',
        targetWord: 'WHEEL',
        par: 3,
        tray: ['TS', 'EL', 'HW', 'RE', 'AL', 'MY'],
      },
      {
        id: 'E3-P4',
        title: 'Proof IV · Starlight',
        startWord: 'CHARM',
        targetWord: 'STAND',
        par: 3,
        tray: ['KL', 'ST', 'DN', 'RS', 'PR', 'VE'],
      },
      {
        id: 'E3-P5',
        title: 'Proof V · Riverbend',
        startWord: 'LIGHT',
        targetWord: 'RIVER',
        par: 3,
        tray: ['IR', 'VE', 'RE', 'FI', 'RS', 'ST'],
      },
    ],
  },
];

const DECOY_BANK = ['ST', 'RE', 'AN', 'CH', 'PL', 'OR', 'EL', 'AR', 'NT', 'SH', 'TR', 'AL', 'IN', 'ER', 'OW'];

/** Build a playable proof instance with immutable-face brass slugs. */
export function instantiateProof(template, index) {
  return {
    index,
    id: template.id,
    title: template.title,
    startWord: template.startWord,
    targetWord: template.targetWord,
    par: template.par,
    tray: template.tray.map((faceA, idx) => createBrassSlug(idx + 1, faceA, idx)),
  };
}

/** Deterministically generate a verified 5-proof edition for any numeric seed. */
export function generateSeededEdition(editionNumber, opts = {}) {
  const numericSeed = opts.seedValue ?? (editionNumber * 7919 + 104729);
  const rng = createSeededRng(numericSeed);
  const proofs = [];
  const usedPairs = new Set();
  const pool = [...CORE_WORDS];

  let guard = 0;
  while (proofs.length < 5 && guard < 450) {
    guard++;
    const startWord = pool[Math.floor(rng() * pool.length)];
    const targetWord = pool[Math.floor(rng() * pool.length)];
    const pairKey = `${startWord}->${targetWord}`;
    if (startWord === targetWord || usedPairs.has(pairKey)) continue;

    const desiredPar = proofs.length >= 3 ? 4 : 3;
    const path = findShortestOverprintPath(startWord, targetWord, CORE_WORDS, desiredPar);
    if (!path || path.length < 3) continue;

    const trayFaces = path.map((step, i) => {
      const flipStart = (i + proofs.length) % 2 === 0 && step.slug[0] !== step.slug[1];
      return flipStart ? step.slug[1] + step.slug[0] : step.slug;
    });

    const slugLettersSet = new Set(trayFaces);
    for (let d = 0; d < DECOY_BANK.length && trayFaces.length < 6; d++) {
      const pick = DECOY_BANK[(Math.floor(rng() * DECOY_BANK.length) + d) % DECOY_BANK.length];
      if (!slugLettersSet.has(pick) && !slugLettersSet.has(pick[1] + pick[0])) {
        slugLettersSet.add(pick);
        trayFaces.push(pick);
      }
    }

    for (let i = trayFaces.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [trayFaces[i], trayFaces[j]] = [trayFaces[j], trayFaces[i]];
    }

    const testTray = trayFaces.map((faceA, idx) => createBrassSlug(idx + 1, faceA, idx));
    const verified = findPathWithTray(startWord, targetWord, testTray, path.length, [startWord]);
    if (!verified || verified.length !== path.length) continue;

    const shorter = path.length > 2 ? findPathWithTray(startWord, targetWord, testTray, path.length - 1, [startWord]) : null;
    if (shorter) continue;

    usedPairs.add(pairKey);
    const numerals = ['I', 'II', 'III', 'IV', 'V'];
    proofs.push({
      id: `E${editionNumber}-P${proofs.length + 1}`,
      title: `Proof ${numerals[proofs.length]} · ${startWord} Press`,
      startWord,
      targetWord,
      par: path.length,
      tray: trayFaces,
    });
  }

  while (proofs.length < 5) {
    const fallback = CURATED_EDITIONS[proofs.length % CURATED_EDITIONS.length].proofs[proofs.length];
    proofs.push({ ...fallback, id: `E${editionNumber}-P${proofs.length + 1}` });
  }

  return {
    number: editionNumber,
    mode: opts.mode ?? 'seeded',
    title: opts.title ?? `Press Edition #${editionNumber}`,
    subtitle: opts.subtitle ?? 'Seeded offline broadsheet edition',
    proofs: proofs.map((p, i) => instantiateProof(p, i)),
  };
}

/** Load an edition by 1-based edition number (1..3 curated, 4+ deterministic seeded). */
export function loadEdition(editionNumber) {
  const num = Math.max(1, Math.floor(editionNumber));
  const curated = CURATED_EDITIONS.find((e) => e.number === num);
  if (curated) {
    return {
      number: curated.number,
      mode: 'edition',
      title: curated.title,
      subtitle: curated.subtitle,
      proofs: curated.proofs.map((p, i) => instantiateProof(p, i)),
    };
  }
  return generateSeededEdition(num);
}

/** Deterministic offline Daily Press edition keyed to a YYYY-MM-DD calendar date. */
export function loadDailyEdition(dateStr = '2026-12-05') {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return generateSeededEdition(99, {
    seedValue: hash >>> 0,
    mode: 'daily',
    title: `Daily Press · ${dateStr}`,
    subtitle: 'Offline daily broadsheet — same seed for every typesetter',
  });
}
