import { agoraPot, CHOUS, type Clock, levelFor, POT, secondsLeft } from './model.js';

const SVG = 'http://www.w3.org/2000/svg';
/** Drawing units are millimetres of the real pot. */
const CX = 170;
const FLOOR = 300;
const WALL = 7;
const BASE = 14;
const MM = 1000;

const y = (h: number) => FLOOR - h * MM;
const r = (h: number) => agoraPot.radius(h) * MM;

export const OVERFLOW = levelFor(agoraPot, POT.capacity);
const outletX = CX + r(0) + WALL;
/** Where water leaves the bronze tube, in drawing units. */
export const MOUTH = { x: outletX + 18 + 26, y: FLOOR - 7 };

function el<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string | number>,
  text?: string,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The level, in metres, at which a full-running pot has `seconds` left. */
function levelWithSecondsLeft(clock: Pick<Clock, 'vessel' | 'k'>, seconds: number): number {
  let lo = 0;
  let hi: number = POT.capacity;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (secondsLeft(clock, mid) < seconds) lo = mid;
    else hi = mid;
  }
  return levelFor(agoraPot, (lo + hi) / 2);
}

export interface PotView {
  readonly svg: SVGSVGElement;
  update(litres: number, flowing: boolean, stopped: boolean): void;
}

/** A section through the Agora clepsydra, drawn to its published dimensions. */
export function drawPot(clock: Pick<Clock, 'vessel' | 'k'>): PotView {
  const svg = el('svg', {
    viewBox: '0 24 480 392',
    class: 'pot',
    role: 'img',
    'aria-labelledby': 'pot-title pot-desc',
  });
  svg.append(
    el('title', { id: 'pot-title' }, 'Section through the Agora water clock'),
    el(
      'desc',
      { id: 'pot-desc' },
      'A pail 232 mm high, 117 mm across at the base and 280 mm at the rim, with an overflow hole near the rim and a bronze outlet tube at the foot. Marks inside show how many minutes of outflow remain at each level.',
    ),
  );

  const H = POT.height;
  type P = [number, number];
  const inner: [P, P, P, P] = [
    [CX - r(0), FLOOR],
    [CX - r(H), y(H)],
    [CX + r(H), y(H)],
    [CX + r(0), FLOOR],
  ];
  // The clay body: outer profile, heavy flat base, thickened rim.
  const outer = [
    [CX - r(H) - WALL, y(H)],
    [CX - r(0) - WALL, FLOOR + BASE],
    [CX + r(0) + WALL, FLOOR + BASE],
    [CX + r(H) + WALL, y(H)],
  ];
  // A U-shaped wall: down the outside, across the base, up the outside, then back down the inside.
  const [innerLeftFloor, innerLeftTop, innerRightTop, innerRightFloor] = inner;
  const bodyPath = `M${outer.map((p) => p.join(' ')).join(' L')} L${[
    innerRightTop,
    innerRightFloor,
    innerLeftFloor,
    innerLeftTop,
  ]
    .map((p) => p.join(' '))
    .join(' L')} Z`;
  svg.append(el('path', { d: bodyPath, class: 'pot-clay' }));
  svg.append(
    el('rect', {
      x: CX - r(H) - WALL - 3,
      y: y(H) - 6,
      width: 2 * (r(H) + WALL + 3),
      height: 9,
      rx: 4.5,
      class: 'pot-clay pot-rim',
    }),
  );
  // Inside wall: the glaze wash Young describes.
  svg.append(
    el('polyline', { points: inner.map((p) => p.join(',')).join(' '), class: 'pot-glaze' }),
  );

  const water = el('path', { class: 'pot-water', d: '' });
  const surface = el('line', { class: 'pot-surface' });
  svg.append(water, surface);

  // Minute marks: where a running pot has 1 to 5 minutes left (model), and the half-way chous.
  const marks = el('g', { class: 'pot-marks' });
  for (let minutes = 1; minutes <= 5; minutes++) {
    const h = levelWithSecondsLeft(clock, minutes * 60);
    const x0 = CX - r(h);
    marks.append(
      el('line', { x1: x0, y1: y(h), x2: x0 + 22, y2: y(h), class: 'pot-tick' }),
      el('text', { x: x0 + 26, y: y(h) + 3.5, class: 'pot-label' }, `${minutes} min`),
    );
  }
  const hc = levelFor(agoraPot, CHOUS);
  marks.append(
    el('line', { x1: CX - r(hc) + 70, y1: y(hc), x2: CX + r(hc), y2: y(hc), class: 'pot-chous' }),
    el(
      'text',
      { x: CX + r(hc) - 4, y: y(hc) - 5, class: 'pot-label', 'text-anchor': 'end' },
      'one chous left',
    ),
  );
  svg.append(marks);

  // Overflow hole (9 mm), centred above the spout just below the rim.
  svg.append(
    el('circle', { cx: CX + r(OVERFLOW) + WALL / 2, cy: y(OVERFLOW), r: 4.5, class: 'pot-hole' }),
    el(
      'text',
      { x: CX + r(OVERFLOW) + WALL + 10, y: y(OVERFLOW) + 4, class: 'pot-label' },
      'overflow hole',
    ),
  );

  // Clay spout and the 26 mm bronze tube.
  svg.append(
    el('path', { d: `M${outletX} ${FLOOR - 16} h18 v18 h-18 Z`, class: 'pot-clay' }),
    el('rect', {
      x: outletX + 18,
      y: MOUTH.y - 3,
      width: 26,
      height: 6,
      rx: 1.5,
      class: 'pot-bronze',
    }),
    el(
      'text',
      { x: outletX + 40, y: FLOOR + 30, class: 'pot-label', 'text-anchor': 'end' },
      'bronze tube',
    ),
  );

  // Outflow and the basin that catches it.
  const stream = el('path', {
    class: 'pot-stream',
    d: `M${MOUTH.x} ${MOUTH.y} q 14 4 18 30 t 4 70`,
  });
  svg.append(stream);
  svg.append(el('path', { class: 'pot-basin', d: `M${MOUTH.x - 18} ${FLOOR + 92} q 40 26 80 0` }));

  const stopper = el(
    'text',
    { x: MOUTH.x + 6, y: MOUTH.y - 12, class: 'pot-label pot-stop-label' },
    '',
  );
  const hint = el(
    'text',
    { x: MOUTH.x + 64, y: MOUTH.y + 4, class: 'pot-label pot-hint' },
    'the official’s thumb',
  );
  svg.append(stopper, hint);

  return {
    svg,
    update(litres, flowing, stopped) {
      const h = levelFor(agoraPot, litres);
      if (litres <= 0) {
        water.setAttribute('d', '');
        surface.setAttribute('visibility', 'hidden');
      } else {
        water.setAttribute(
          'd',
          `M${CX - r(0)} ${FLOOR} L${CX - r(h)} ${y(h)} L${CX + r(h)} ${y(h)} L${CX + r(0)} ${FLOOR} Z`,
        );
        surface.setAttribute('visibility', 'visible');
        surface.setAttribute('x1', String(CX - r(h)));
        surface.setAttribute('x2', String(CX + r(h)));
        surface.setAttribute('y1', String(y(h)));
        surface.setAttribute('y2', String(y(h)));
      }
      stream.classList.toggle('is-flowing', flowing && litres > 0);
      stopper.textContent = stopped ? 'stopped' : '';
    },
  };
}
