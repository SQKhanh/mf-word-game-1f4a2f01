// Curated 5-proof editions and deterministic seeded procedural edition generator.

import { CORE_WORDS } from './lexicon.js';
import { applyOverprint, flipSlug, WINDOW_COUNT } from './press-rules.js';
import { findPathWithTray, findShortestOverprintPath } from './solver.js';

/** Mulberry32 deterministic PRNG for seeded editions and screenshots. */
export function createSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTray(specs) {
  return specs.map((spec, idx) => ({
    id: idx + 1,
    letters: spec.letters,
    flipped: false,
    used: false,
    keyHint: String(idx + 1),
  }));
}

export const CURATED_EDITIONS = [
  {
    number: 1,
    title: 'Morning Press',
    subtitle: 'Foundational letterpress proofs & reversible brass slugs',
    proofs: [
      {
        id: 'E1-P1',
        title: 'Proof I · First Impression',
        startWord: 'STONE',
        targetWord: 'OLIVE',
        par: 3,
        tray: [
          { letters: 'LA', flipped: true },  // flips to AL -> ALONE
          { letters: 'VI', flipped: true },  // flips to IV -> ALIVE
          { letters: 'OL', flipped: false }, // -> OLIVE
          { letters: 'PH', flipped: false },
          { letters: 'RE', flipped: true },
          { letters: 'NK', flipped: false },
        ],
      },
      {
        id: 'E1-P2',
        title: 'Proof II · Windward Sheet',
        startWord: 'CRANE',
        targetWord: 'DRIFT',
        par: 3,
        tray: [
          { letters: 'TF', flipped: true },  // flips to FT -> CRAFT
          { letters: 'DR', flipped: false }, // -> DRAFT
          { letters: 'IR', flipped: true },  // flips to RI -> DRIFT
          { letters: 'ES', flipped: false },
          { letters: 'OA', flipped: false },
          { letters: 'ST', flipped: false },
        ],
      },
      {
        id: 'E1-P3',
        title: 'Proof III · Double-Ink Folio',
        startWord: 'BREAD',
        targetWord: 'BLINK',
        par: 4,
        tray: [
          { letters: 'KA', flipped: true },  // flips to AK -> BREAK
          { letters: 'IC', flipped: false }, // -> BRICK
          { letters: 'OL', flipped: true },  // flips to LO -> BLOCK
          { letters: 'IN', flipped: false }, // -> BLINK
          { letters: 'AR', flipped: false },
          { letters: 'OW', flipped: true },
          { letters: 'ST', flipped: false },
        ],
      },
      {
        id: 'E1-P4',
        title: 'Proof IV · Ember & Light',
        startWord: 'SPARK',
        targetWord: 'SHINE',
        par: 3,
        tray: [
          { letters: 'HS', flipped: true },  // flips to SH -> SHARK
          { letters: 'DE', flipped: false }, // -> SHADE
          { letters: 'NI', flipped: true },  // flips to IN -> SHINE
          { letters: 'PE', flipped: false },
          { letters: 'LO', flipped: false },
          { letters: 'TR', flipped: true },
        ],
      },
      {
        id: 'E1-P5',
        title: 'Proof V · Master Broadsheet',
        startWord: 'CLOUD',
        targetWord: 'BRUSH',
        par: 3,
        tray: [
          { letters: 'HT', flipped: true },  // flips to TH -> CLOTH
          { letters: 'RB', flipped: true },  // flips to BR -> BROTH
          { letters: 'US', flipped: false }, // -> BRUSH
          { letters: 'OK', flipped: false },
          { letters: 'AM', flipped: true },
          { letters: 'EL', flipped: false },
          { letters: 'ST', flipped: false },
        ],
      },
    ],
  },
  {
    number: 2,
    title: 'Evening Folio',
    subtitle: 'Crisp cross-letter swaps & tight brass trays',
    proofs: [
      {
        id: 'E2-P1',
        title: 'Proof I · Loom & Thread',
        startWord: 'STEEL',
        targetWord: 'QUILT',
        par: 3,
        tray: [
          { letters: 'LI', flipped: true },  // IL -> STILL
          { letters: 'UQ', flipped: true },  // QU -> QUILL
          { letters: 'LT', flipped: false }, // LT -> QUILT
          { letters: 'WH', flipped: false },
          { letters: 'AL', flipped: false },
          { letters: 'RE', flipped: true },
        ],
      },
      {
        id: 'E2-P2',
        title: 'Proof II · Harbour Watch',
        startWord: 'SHORE',
        targetWord: 'GRAIN',
        par: 3,
        tray: [
          { letters: 'DA', flipped: true },  // AD -> SHADE
          { letters: 'GR', flipped: false }, // GR -> GRADE
          { letters: 'NI', flipped: true },  // IN -> GRAIN
          { letters: 'SS', flipped: false },
          { letters: 'PL', flipped: false },
          { letters: 'TE', flipped: false },
        ],
      },
      {
        id: 'E2-P3',
        title: 'Proof III · Winter Type',
        startWord: 'PRINT',
        targetWord: 'FROST',
        par: 3,
        tray: [
          { letters: 'LF', flipped: true },  // FL -> FLINT
          { letters: 'RO', flipped: false }, // RO -> FRONT
          { letters: 'SO', flipped: true },  // OS -> FROST
          { letters: 'OA', flipped: false },
          { letters: 'RA', flipped: false },
          { letters: 'CH', flipped: false },
        ],
      },
      {
        id: 'E2-P4',
        title: 'Proof IV · Workshop Clamp',
        startWord: 'HEART',
        targetWord: 'CLAMP',
        par: 3,
        tray: [
          { letters: 'TS', flipped: true },  // ST -> START
          { letters: 'MP', flipped: false }, // MP -> STAMP
          { letters: 'LC', flipped: true },  // CL -> CLAMP
          { letters: 'SW', flipped: false },
          { letters: 'CH', flipped: false },
          { letters: 'OR', flipped: false },
        ],
      },
      {
        id: 'E2-P5',
        title: 'Proof V · Velvet Chime',
        startWord: 'VOICE',
        targetWord: 'SHAPE',
        par: 3,
        tray: [
          { letters: 'LS', flipped: true },  // SL -> SLICE
          { letters: 'OP', flipped: false }, // OP -> SLOPE
          { letters: 'AH', flipped: true },  // HA -> SHAPE
          { letters: 'ID', flipped: false },
          { letters: 'GR', flipped: false },
          { letters: 'NT', flipped: false },
        ],
      },
    ],
  },
  {
    number: 3,
    title: 'Collector Sheet',
    subtitle: 'Deep ink chains & deceptive decoys',
    proofs: [
      {
        id: 'E3-P1',
        title: 'Proof I · Glassworks',
        startWord: 'GLASS',
        targetWord: 'BLEND',
        par: 3,
        tray: [
          { letters: 'RB', flipped: true },  // BR -> BRASS
          { letters: 'LE', flipped: false }, // LE -> BLESS
          { letters: 'DN', flipped: true },  // ND -> BLEND
          { letters: 'VE', flipped: false },
          { letters: 'WE', flipped: false },
          { letters: 'CH', flipped: false },
        ],
      },
      {
        id: 'E3-P2',
        title: 'Proof II · Night Watch',
        startWord: 'CROWN',
        targetWord: 'BLINK',
        par: 3,
        tray: [
          { letters: 'LB', flipped: true },  // BL -> BLOWN
          { letters: 'CK', flipped: false }, // CK -> BLOCK
          { letters: 'NI', flipped: true },  // IN -> BLINK
          { letters: 'OD', flipped: false },
          { letters: 'EN', flipped: false },
          { letters: 'AR', flipped: false },
        ],
      },
      {
        id: 'E3-P3',
        title: 'Proof III · Steam & Wheel',
        startWord: 'DREAM',
        targetWord: 'WHEEL',
        par: 3,
        tray: [
          { letters: 'TS', flipped: true },  // ST -> STEAM
          { letters: 'EL', flipped: false }, // EL -> STEEL
          { letters: 'HW', flipped: true },  // WH -> WHEEL
          { letters: 'RE', flipped: false },
          { letters: 'AL', flipped: false },
          { letters: 'MY', flipped: false },
        ],
      },
      {
        id: 'E3-P4',
        title: 'Proof IV · Starlight',
        startWord: 'CHARM',
        targetWord: 'STAND',
        par: 3,
        tray: [
          { letters: 'KL', flipped: true },  // LK -> CHALK
          { letters: 'ST', flipped: false }, // ST -> STALK
          { letters: 'DN', flipped: true },  // ND -> STAND
          { letters: 'RS', flipped: false },
          { letters: 'PR', flipped: false },
          { letters: 'VE', flipped: false },
        ],
      },
      {
        id: 'E3-P5',
        title: 'Proof V · Riverbend',
        startWord: 'LIGHT',
        targetWord: 'RIVER',
        par: 3,
        tray: [
          { letters: 'IR', flipped: true },  // RI -> RIGHT
          { letters: 'VE', flipped: false }, // VE -> RIVET
          { letters: 'RE', flipped: true },  // ER -> RIVER
          { letters: 'FI', flipped: false },
          { letters: 'RS', flipped: false },
          { letters: 'ST', flipped: false },
        ],
      },
    ],
  },
];

const DECOY_BANK = ['ST', 'RE', 'AN', 'CH', 'PL', 'OR', 'EL', 'AR', 'NT', 'SH', 'TR', 'AL', 'IN', 'ER', 'OW'];

/** Build a playable proof instance from a proof template. */
export function instantiateProof(template, index) {
  return {
    index,
    id: template.id,
    title: template.title,
    startWord: template.startWord,
    targetWord: template.targetWord,
    par: template.par,
    tray: buildTray(template.tray),
  };
}

/** Deterministically generate a verified 5-proof edition for any editionNumber >= 4. */
export function generateSeededEdition(editionNumber) {
  const rng = createSeededRng(editionNumber * 7919 + 104729);
  const proofs = [];
  const usedPairs = new Set();
  const pool = [...CORE_WORDS];

  let guard = 0;
  while (proofs.length < 5 && guard < 400) {
    guard++;
    const startWord = pool[Math.floor(rng() * pool.length)];
    const targetWord = pool[Math.floor(rng() * pool.length)];
    const pairKey = `${startWord}->${targetWord}`;
    if (startWord === targetWord || usedPairs.has(pairKey)) continue;

    const desiredPar = proofs.length >= 3 ? 4 : 3;
    const path = findShortestOverprintPath(startWord, targetWord, CORE_WORDS, desiredPar);
    if (!path || path.length < 3) continue;

    const traySpecs = path.map((step, i) => {
      const shouldFlip = (i + proofs.length) % 2 === 0 && step.slug[0] !== step.slug[1];
      return {
        letters: shouldFlip ? step.slug[1] + step.slug[0] : step.slug,
        flipped: shouldFlip,
      };
    });

    const slugLettersSet = new Set(traySpecs.map((s) => s.letters));
    for (let d = 0; d < DECOY_BANK.length && traySpecs.length < 6; d++) {
      const pick = DECOY_BANK[(Math.floor(rng() * DECOY_BANK.length) + d) % DECOY_BANK.length];
      if (!slugLettersSet.has(pick) && !slugLettersSet.has(pick[1] + pick[0])) {
        slugLettersSet.add(pick);
        traySpecs.push({ letters: pick, flipped: rng() > 0.5 });
      }
    }

    // Shuffle tray deterministically
    for (let i = traySpecs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [traySpecs[i], traySpecs[j]] = [traySpecs[j], traySpecs[i]];
    }

    const testTray = buildTray(traySpecs);
    const verified = findPathWithTray(startWord, targetWord, testTray, path.length, [startWord]);
    if (!verified || verified.length !== path.length) continue;

    // Ensure it isn't trivially solved in fewer moves using decoys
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
      tray: traySpecs,
    });
  }

  // Fallback to curated proof templates if RNG guard is reached
  while (proofs.length < 5) {
    const fallback = CURATED_EDITIONS[proofs.length % CURATED_EDITIONS.length].proofs[proofs.length];
    proofs.push({ ...fallback, id: `E${editionNumber}-P${proofs.length + 1}` });
  }

  return {
    number: editionNumber,
    title: `Press Edition #${editionNumber}`,
    subtitle: 'Seeded offline broadsheet edition',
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
      title: curated.title,
      subtitle: curated.subtitle,
      proofs: curated.proofs.map((p, i) => instantiateProof(p, i)),
    };
  }
  return generateSeededEdition(num);
}
