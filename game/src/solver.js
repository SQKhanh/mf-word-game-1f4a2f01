// Exact BFS tray solver, procedural path finder, and 2-stage dynamic hint engine.

import { applyOverprint, flipSlug, WINDOW_COUNT } from './press-rules.js';
import { isValidWord } from './lexicon.js';

/**
 * Find the shortest winning move sequence using only unused slugs from `tray`
 * (allowing each slug to be used in its current or flipped orientation).
 */
export function findPathWithTray(startWord, targetWord, tray, maxDepth = 6, blockedWords = []) {
  if (startWord === targetWord) return [];
  const available = tray.filter((s) => !s.used);
  const initialMask = 0;
  const blocked = new Set(blockedWords);

  const queue = [{ word: startWord, mask: initialMask, moves: [] }];
  const visited = new Set([`${startWord}|0`]);

  let head = 0;
  while (head < queue.length) {
    const node = queue[head++];
    if (node.moves.length >= maxDepth) continue;

    for (let i = 0; i < available.length; i++) {
      if ((node.mask & (1 << i)) !== 0) continue;
      const slug = available[i];
      const nextMask = node.mask | (1 << i);

      const orientations = slug.letters[0] === slug.letters[1]
        ? [{ letters: slug.letters, needFlip: false }]
        : [
            { letters: slug.letters, needFlip: false },
            { letters: flipSlug(slug).letters, needFlip: true },
          ];

      for (const opt of orientations) {
        for (let win = 0; win < WINDOW_COUNT; win++) {
          const { nextWord, changedCount } = applyOverprint(node.word, opt.letters, win);
          if (changedCount === 0) continue;
          if (nextWord !== targetWord && blocked.has(nextWord)) continue;
          if (node.moves.some((m) => m.nextWord === nextWord)) continue;
          if (!isValidWord(nextWord)) continue;

          const move = {
            slugId: slug.id,
            letters: opt.letters,
            needFlip: opt.needFlip,
            windowIndex: win,
            nextWord,
          };
          const nextMoves = [...node.moves, move];
          if (nextWord === targetWord) return nextMoves;

          const stateKey = `${nextWord}|${nextMask}`;
          if (!visited.has(stateKey)) {
            visited.add(stateKey);
            queue.push({ word: nextWord, mask: nextMask, moves: nextMoves });
          }
        }
      }
    }
  }
  return null;
}

/**
 * Find a shortest overprint path between two words over `coreWords`
 * (used by the procedural seeded edition generator).
 */
export function findShortestOverprintPath(startWord, targetWord, coreWords, maxDepth = 4) {
  if (startWord === targetWord) return [];
  const coreSet = new Set(coreWords);
  const byTri = new Map();

  for (const word of coreSet) {
    for (let win = 0; win < WINDOW_COUNT; win++) {
      const pattern = word.slice(0, win) + '..' + word.slice(win + 2);
      let list = byTri.get(pattern);
      if (!list) {
        list = [];
        byTri.set(pattern, list);
      }
      list.push({ word, slug: word.slice(win, win + 2), win });
    }
  }

  const queue = [{ word: startWord, steps: [] }];
  const seen = new Set([startWord]);
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.steps.length >= maxDepth) continue;

    for (let win = 0; win < WINDOW_COUNT; win++) {
      const pattern = cur.word.slice(0, win) + '..' + cur.word.slice(win + 2);
      const neighbors = byTri.get(pattern) ?? [];
      for (const nb of neighbors) {
        if (nb.word === cur.word || seen.has(nb.word)) continue;
        const nextSteps = [...cur.steps, { word: nb.word, slug: nb.slug, win }];
        if (nb.word === targetWord) return nextSteps;
        seen.add(nb.word);
        queue.push({ word: nb.word, steps: nextSteps });
      }
    }
  }
  return null;
}

/** Compute an adaptive 2-stage hint from the current press bed and remaining tray. */
export function computeDynamicHint(proofState) {
  const path = findPathWithTray(
    proofState.currentWord,
    proofState.targetWord,
    proofState.tray,
    proofState.tray.filter((s) => !s.used).length,
    proofState.usedWords,
  );
  if (!path || path.length === 0) {
    return {
      solvable: false,
      message: 'Dead end with remaining slugs — press Undo (Z) or Reset to try another order.',
    };
  }
  return {
    solvable: true,
    move: path[0],
    stepsLeft: path.length,
  };
}
