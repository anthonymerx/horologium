import { agoraPot, CHOUS, calibrate, drainTime, levelFor, POT } from './model.js';

const SVG = 'http://www.w3.org/2000/svg';
const W = 640;
const HGT = 300;
const PAD = { left: 56, right: 150, top: 18, bottom: 44 };
const MAX_MIN = 6.5;
const MAX_MM = 240;

const sx = (minutes: number) => PAD.left + (minutes / MAX_MIN) * (W - PAD.left - PAD.right);
const sy = (mm: number) => HGT - PAD.bottom - (mm / MAX_MM) * (HGT - PAD.top - PAD.bottom);

function node<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string | number>,
  text?: string,
): SVGElementTagNameMap[K] {
  const n = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (text !== undefined) n.textContent = text;
  return n;
}

/** Litres left in the Agora pot against minutes after the tube is opened, from full. */
function outflow(): { t: number; litres: number }[] {
  const k = calibrate(agoraPot, POT.capacity, POT.emptyingTime);
  const full = levelFor(agoraPot, POT.capacity);
  const points: { t: number; litres: number }[] = [];
  for (let i = 0; i <= 80; i++) {
    const litres = POT.capacity * (1 - i / 80);
    const h = levelFor(agoraPot, litres);
    points.push({ t: drainTime(agoraPot, k, full, h, 600) / 60, litres });
  }
  return points;
}

export function clockMinutesForChoes(): { first: number; second: number } {
  const k = calibrate(agoraPot, POT.capacity, POT.emptyingTime);
  const full = levelFor(agoraPot, POT.capacity);
  const half = levelFor(agoraPot, CHOUS);
  return {
    first: drainTime(agoraPot, k, full, half) / 60,
    second: drainTime(agoraPot, k, half, 0) / 60,
  };
}

/** Water left against time: the model of the Agora pot beside a steady three minutes a chous. */
export function drawLevelChart(): SVGSVGElement {
  const svg = node('svg', {
    viewBox: `0 0 ${W} ${HGT}`,
    class: 'level-chart',
    role: 'img',
    'aria-labelledby': 'chart-title chart-desc',
  });
  const { first } = clockMinutesForChoes();
  const ly = (litres: number) => sy((litres / 7) * MAX_MM);
  svg.append(
    node('title', { id: 'chart-title' }, 'Water left in the Agora pot against time'),
    node(
      'desc',
      { id: 'chart-desc' },
      `From full, the model pot loses its first chous in ${formatMinutes(first)} and its second in the remaining time to six minutes. A steady rate of three minutes a chous would be a straight line.`,
    ),
  );
  const axes = node('g', { class: 'chart-axes' });
  for (let m = 0; m <= 6; m++) {
    axes.append(
      node('line', { x1: sx(m), x2: sx(m), y1: sy(0), y2: sy(0) + 5, class: 'chart-tick' }),
      node(
        'text',
        { x: sx(m), y: sy(0) + 20, 'text-anchor': 'middle', class: 'chart-label' },
        String(m),
      ),
    );
  }
  for (const litres of [0, 2, 4, 6]) {
    axes.append(
      node('line', {
        x1: PAD.left,
        x2: W - PAD.right,
        y1: ly(litres),
        y2: ly(litres),
        class: 'chart-grid',
      }),
      node(
        'text',
        { x: PAD.left - 8, y: ly(litres) + 4, 'text-anchor': 'end', class: 'chart-label' },
        String(litres),
      ),
    );
  }
  axes.append(
    node(
      'text',
      { x: sx(3.25), y: HGT - 6, 'text-anchor': 'middle', class: 'chart-label' },
      'minutes after the tube is opened',
    ),
    node(
      'text',
      {
        x: 14,
        y: ly(3.5),
        class: 'chart-label',
        transform: `rotate(-90 14 ${ly(3.5)})`,
        'text-anchor': 'middle',
      },
      'litres left',
    ),
    node('line', {
      x1: PAD.left,
      x2: W - PAD.right,
      y1: ly(CHOUS),
      y2: ly(CHOUS),
      class: 'chart-chous',
    }),
    node(
      'text',
      { x: W - PAD.right + 10, y: ly(CHOUS) + 4, class: 'chart-label' },
      'one chous left',
    ),
  );
  svg.append(axes);

  const steady = node('polyline', {
    points: `${sx(0)},${ly(POT.capacity)} ${sx(6)},${ly(0)}`,
    class: 'chart-even',
  });
  const model = node('polyline', {
    points: outflow()
      .map((p) => `${sx(p.t).toFixed(1)},${ly(p.litres).toFixed(1)}`)
      .join(' '),
    class: 'chart-agora',
  });
  svg.append(steady, model);
  svg.append(
    node('circle', { cx: sx(first), cy: ly(CHOUS), r: 5, class: 'chart-dot' }),
    node(
      'text',
      { x: sx(first) - 10, y: ly(CHOUS) + 22, 'text-anchor': 'end', class: 'chart-note' },
      formatMinutes(first),
    ),
    node('circle', { cx: sx(3), cy: ly(CHOUS), r: 4, class: 'chart-dot chart-dot-steady' }),
    node('text', { x: sx(3) + 10, y: ly(CHOUS) - 10, class: 'chart-note' }, '3 min'),
    node(
      'text',
      { x: sx(1.0) + 12, y: ly(5.6) - 18, class: 'chart-name' },
      'steady, three minutes a chous',
    ),
    node(
      'text',
      { x: sx(3.9), y: ly(0.75), 'text-anchor': 'end', class: 'chart-name chart-name-agora' },
      'model of the Agora pot',
    ),
  );
  return svg;
}

export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes * 60);
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')} s`;
}
