// Axial 37-hex archipelago geometry, neighbor queries, and pixel projections for LIGHTKEEPER.

export const GRID_RADIUS = 3;

export const HEX_DIRECTIONS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

/** Canonical string key for axial coordinates (q, r). */
export function hexKey(q, r) {
  return `${q},${r}`;
}

/** Parse a canonical "q,r" key back into { q, r }. */
export function parseHexKey(key) {
  const [q, r] = String(key).split(',').map(Number);
  return { q, r };
}

/** Return axial distance between two hex coordinates. */
export function hexDistance(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = (-a.q - a.r) - (-b.q - b.r);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

/** Return true if two hex keys are immediate neighbors on the grid. */
export function areHexesAdjacent(keyA, keyB) {
  return hexDistance(parseHexKey(keyA), parseHexKey(keyB)) === 1;
}

/** Generate all valid neighbor keys within GRID_RADIUS of (q, r). */
export function getHexNeighbors(q, r, radius = GRID_RADIUS) {
  const out = [];
  for (const [dq, dr] of HEX_DIRECTIONS) {
    const nq = q + dq;
    const nr = r + dr;
    if (Math.abs(nq) <= radius && Math.abs(nr) <= radius && Math.abs(nq + nr) <= radius) {
      out.push(hexKey(nq, nr));
    }
  }
  return out;
}

/** Generate all 37 axial hex coordinates in row-major order for radius = 3. */
export function generateHexRing(radius = GRID_RADIUS) {
  const coords = [];
  for (let r = -radius; r <= radius; r++) {
    const qMin = Math.max(-radius, -r - radius);
    const qMax = Math.min(radius, -r + radius);
    for (let q = qMin; q <= qMax; q++) {
      coords.push({ q, r, key: hexKey(q, r) });
    }
  }
  return coords;
}

/** Project pointy-top axial (q, r) onto SVG pixel coordinates. */
export function axialToPixel(q, r, hexRadius, centerX, centerY) {
  const x = centerX + hexRadius * Math.sqrt(3) * (q + r / 2);
  const y = centerY + hexRadius * 1.5 * r;
  return { x, y };
}

/** Compute SVG polygon points string for a pointy-top hex centered at (cx, cy). */
export function hexPolygonPoints(cx, cy, hexRadius) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + hexRadius * Math.cos(angle)).toFixed(2)},${(cy + hexRadius * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}
