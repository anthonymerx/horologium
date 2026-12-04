import { describe, expect, it } from 'vitest';
import {
  ALLOTMENTS,
  agoraClock,
  agoraPot,
  CHOUS,
  calibrate,
  drainTime,
  evenFallVessel,
  idealConstant,
  levelFor,
  minutesAtYoungsRate,
  POT,
  secondsLeft,
  step,
  volumeBelow,
} from '../src/keepers/model.js';

describe('the Agora clepsydra model', () => {
  it('reproduces the published profile', () => {
    // A frustum 0.232 m high from 0.117 m to 0.28 m across holds about 7.58 litres to the rim.
    expect(volumeBelow(agoraPot, POT.height)).toBeCloseTo(7.583, 2);
  });

  it('puts the overflow level just below the rim for 6.44 litres', () => {
    const h = levelFor(agoraPot, POT.capacity);
    expect(volumeBelow(agoraPot, h)).toBeCloseTo(6.44, 3);
    expect((POT.height - h) * 1000).toBeGreaterThan(15);
    expect((POT.height - h) * 1000).toBeLessThan(25);
  });

  it('empties a full pot in Young’s mean of six minutes once calibrated', () => {
    const clock = agoraClock();
    expect(secondsLeft(clock, POT.capacity)).toBeCloseTo(360, 0);
    let t = 0;
    while (clock.litres > 0 && t < 1000) {
      step(clock, 1);
      t += 1;
    }
    expect(t).toBeGreaterThanOrEqual(358);
    expect(t).toBeLessThanOrEqual(362);
  });

  it('shows that the ideal 4 mm opening alone would take about six and a half minutes', () => {
    const t = drainTime(
      agoraPot,
      idealConstant(POT.outletDiameter),
      levelFor(agoraPot, POT.capacity),
    );
    expect(t / 60).toBeCloseTo(6.45, 1);
    // The calibrated constant is about 8% above the ideal one: an effective opening near 4.15 mm.
    const k = calibrate(agoraPot, POT.capacity, POT.emptyingTime);
    const effective = POT.outletDiameter * Math.sqrt(k / idealConstant(POT.outletDiameter));
    expect(effective * 1000).toBeCloseTo(4.15, 1);
  });

  it('runs the first chous faster than the second', () => {
    const clock = agoraClock();
    const full = levelFor(agoraPot, POT.capacity);
    const half = levelFor(agoraPot, CHOUS);
    const first = drainTime(agoraPot, clock.k, full, half);
    const second = drainTime(agoraPot, clock.k, half, 0);
    expect(first + second).toBeCloseTo(360, 0);
    expect(first / 60).toBeCloseTo(2.12, 1);
    expect(second / 60).toBeCloseTo(3.88, 1);
  });

  it('builds an even-falling vessel whose level drops at a constant rate', () => {
    const vessel = evenFallVessel(POT.height, POT.capacity);
    expect(volumeBelow(vessel, POT.height, 4000)).toBeCloseTo(POT.capacity, 2);
    const k = calibrate(vessel, POT.capacity, POT.emptyingTime);
    const quarter = drainTime(vessel, k, POT.height, POT.height * 0.75);
    expect(quarter).toBeCloseTo(90, 0);
  });

  it('lists the four allotments of Ath. Pol. 67.2 with Young’s three minutes a chous', () => {
    expect(ALLOTMENTS.map((a) => [a.first, a.second])).toEqual([
      [10, 3],
      [7, 2],
      [5, 2],
      [6, 0],
    ]);
    expect(minutesAtYoungsRate(10)).toBe(30);
  });
});
