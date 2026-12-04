// Pure vector SVG components for the mechanical letterpress frame, pivoted lever, and wax seal.

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/** Build the cast-iron & brass letterpress arch header strip above the platen. */
export function createPressArchSvg(windowIndex, isValidReady) {
  const svg = svgEl('svg', {
    class: 'press-arch-svg',
    viewBox: '0 0 640 34',
    width: '100%',
    height: '34',
    'aria-hidden': 'true',
  });

  const defs = svgEl('defs');
  const ironGrad = svgEl('linearGradient', { id: 'ironBar', x1: '0', y1: '0', x2: '0', y2: '1' });
  ironGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#3a332c' }),
    svgEl('stop', { offset: '55%', 'stop-color': '#211c18' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#14100d' }),
  );
  const brassGrad = svgEl('linearGradient', { id: 'brassRail', x1: '0', y1: '0', x2: '0', y2: '1' });
  brassGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#f5d27a' }),
    svgEl('stop', { offset: '50%', 'stop-color': '#c78a22' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#8c5a0c' }),
  );
  defs.append(ironGrad, brassGrad);
  svg.append(defs);

  // Cast-iron beam with brass guide rail
  svg.append(svgEl('rect', { x: 4, y: 6, width: 632, height: 14, rx: 4, fill: 'url(#ironBar)', stroke: '#1c1814', 'stroke-width': 1.5 }));
  svg.append(svgEl('rect', { x: 16, y: 19, width: 608, height: 6, rx: 2, fill: 'url(#brassRail)', stroke: '#6b4306', 'stroke-width': 1 }));

  // Brass rivets along the iron beam
  for (const rx of [20, 62, 578, 620]) {
    svg.append(svgEl('circle', { cx: rx, cy: 13, r: 3, fill: '#e5b85c', stroke: '#4d3206', 'stroke-width': 0.8 }));
  }

  // Engraved platen gauge plate
  svg.append(svgEl('rect', { x: 205, y: 2, width: 230, height: 21, rx: 5, fill: '#2a241f', stroke: '#d6a449', 'stroke-width': 1.4 }));
  const plateText = svgEl('text', {
    x: 320,
    y: 16,
    'text-anchor': 'middle',
    fill: '#f7e4b6',
    'font-family': 'Georgia, serif',
    'font-size': '10.5',
    'font-weight': 'bold',
    'letter-spacing': '1.8',
  });
  plateText.textContent = 'PLATEN NO. 5 · CARRIAGE RAIL';
  svg.append(plateText);

  // Sliding pointer indicator aligned to windowIndex (0..3)
  const slotCenters = [128, 256, 384, 512];
  const cx = slotCenters[windowIndex] ?? 128;
  svg.append(svgEl('polygon', {
    points: `${cx - 10},25 ${cx + 10},25 ${cx},33`,
    fill: isValidReady ? '#1f6b4e' : '#c4422b',
    stroke: '#1c1814',
    'stroke-width': 1.2,
  }));

  return svg;
}

/** Build the pivoted mechanical Impression Lever button beside the press bed. */
export function createImpressionLeverSvg(pulled, enabled) {
  const svg = svgEl('svg', {
    class: 'lever-svg',
    viewBox: '0 0 74 150',
    width: '74',
    height: '150',
    'aria-hidden': 'true',
  });

  const defs = svgEl('defs');
  const shaftGrad = svgEl('linearGradient', { id: 'leverBrass', x1: '0', y1: '0', x2: '1', y2: '0' });
  shaftGrad.append(
    svgEl('stop', { offset: '0%', 'stop-color': '#f5d481' }),
    svgEl('stop', { offset: '55%', 'stop-color': '#c78a22' }),
    svgEl('stop', { offset: '100%', 'stop-color': '#784c08' }),
  );
  defs.append(shaftGrad);
  svg.append(defs);

  // Housing bracket at base
  svg.append(svgEl('rect', { x: 14, y: 102, width: 46, height: 40, rx: 8, fill: '#2c251f', stroke: '#1c1814', 'stroke-width': 2 }));
  svg.append(svgEl('circle', { cx: 37, cy: 122, r: 12, fill: '#b87a14', stroke: '#1c1814', 'stroke-width': 2 }));
  svg.append(svgEl('circle', { cx: 37, cy: 122, r: 5, fill: '#2c251f' }));

  // Pivoting arm + vermilion grip ball
  const angle = pulled ? 34 : enabled ? 10 : -8;
  const armGroup = svgEl('g', { transform: `rotate(${angle} 37 122)` });
  armGroup.append(svgEl('rect', { x: 32, y: 28, width: 10, height: 94, rx: 4, fill: 'url(#leverBrass)', stroke: '#1c1814', 'stroke-width': 1.8 }));
  armGroup.append(svgEl('circle', {
    cx: 37,
    cy: 24,
    r: 16,
    fill: enabled ? '#c4422b' : '#8b7e6d',
    stroke: '#1c1814',
    'stroke-width': 2.2,
  }));
  armGroup.append(svgEl('circle', { cx: 32, cy: 18, r: 4.5, fill: 'rgba(255,255,255,0.35)' }));
  svg.append(armGroup);

  return svg;
}

/** Build an embossed scalloped vermilion wax seal SVG for the Certificate. */
export function createWaxSealSvg(grade) {
  const svg = svgEl('svg', {
    class: 'wax-seal-svg',
    viewBox: '0 0 110 110',
    width: '98',
    height: '98',
    'aria-hidden': 'true',
  });

  // Scalloped wax outer perimeter
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const theta = (i * Math.PI * 2) / 24;
    const r = i % 2 === 0 ? 50 : 44;
    pts.push(`${(55 + Math.cos(theta) * r).toFixed(1)},${(55 + Math.sin(theta) * r).toFixed(1)}`);
  }
  svg.append(svgEl('polygon', {
    points: pts.join(' '),
    fill: '#b83520',
    stroke: '#1c1814',
    'stroke-width': 2.2,
  }));
  svg.append(svgEl('circle', { cx: 55, cy: 55, r: 36, fill: '#c4422b', stroke: '#f4c7a1', 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }));
  svg.append(svgEl('circle', { cx: 55, cy: 55, r: 30, fill: 'none', stroke: '#701b0e', 'stroke-width': 1.5 }));

  const gradeEl = svgEl('text', {
    x: 55,
    y: 62,
    'text-anchor': 'middle',
    fill: '#fff7ee',
    'font-family': 'Georgia, serif',
    'font-size': '34',
    'font-weight': 'bold',
  });
  gradeEl.textContent = grade;
  svg.append(gradeEl);

  const subEl = svgEl('text', {
    x: 55,
    y: 78,
    'text-anchor': 'middle',
    fill: '#fde0cc',
    'font-family': 'Segoe UI, sans-serif',
    'font-size': '8.5',
    'font-weight': 'bold',
    'letter-spacing': '1.6',
  });
  subEl.textContent = 'PRESS SEAL';
  svg.append(subEl);

  return svg;
}
