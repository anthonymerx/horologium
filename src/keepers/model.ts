/**
 * The Athenian court water clock (klepsydra) as a Torricelli outflow vessel.
 *
 * Dimensions are those Young published for the Agora clepsydra, inventory P 2084 (Hesperia 8,
 * 1939, p. 274 n. 2): height 0.232 m, base diameter 0.117 m, rim diameter as restored 0.28 m,
 * bronze outlet tube about 0.004 m across at its outside end. Filled to its overflow hole it
 * holds 6.44 litres, two choes (p. 279), and empties in a mean of six minutes (p. 281).
 *
 * Modern assumptions, stated on the page: the inside follows the published outside profile
 * (a straight-sided frustum, walls ignored), the outlet sits at the floor, and the outflow
 * obeys Torricelli's law. The single unknown, the outflow constant, is set so that a full pot
 * empties in exactly Young's measured mean.
 */

export const GRAVITY = 9.81;
export const POT = {
  height: 0.232,
  baseRadius: 0.117 / 2,
  rimRadius: 0.28 / 2,
  outletDiameter: 0.004,
  /** Litres to the overflow hole, measured with water. */
  capacity: 6.44,
  /** Seconds, Young's mean for a full pot. */
  emptyingTime: 360,
} as const;
export const CHOUS = POT.capacity / 2;

/** A vessel described by its inner radius at each height above the outlet, in metres. */
export interface Vessel {
  readonly name: string;
  readonly height: number;
  radius(h: number): number;
}

export const agoraPot: Vessel = {
  name: 'Agora clepsydra P 2084',
  height: POT.height,
  radius: (h) => POT.baseRadius + ((POT.rimRadius - POT.baseRadius) * h) / POT.height,
};

/** Litres held below height h (metres), by integrating the cross-section. */
export function volumeBelow(vessel: Vessel, h: number, steps = 400): number {
  const top = Math.max(0, Math.min(h, vessel.height));
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const r = vessel.radius(((i + 0.5) / steps) * top);
    sum += Math.PI * r * r;
  }
  return (sum * top * 1000) / steps;
}

/** The height (metres) at which the vessel holds the given litres. */
export function levelFor(vessel: Vessel, litres: number): number {
  if (litres <= 0) return 0;
  let lo = 0;
  let hi = vessel.height;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (volumeBelow(vessel, mid, 200) < litres) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Seconds for the level to fall from h0 to h1 when outflow is k * sqrt(h) cubic metres a second. */
export function drainTime(vessel: Vessel, k: number, h0: number, h1 = 0, steps = 4000): number {
  let t = 0;
  for (let i = 0; i < steps; i++) {
    const h = h1 + ((i + 0.5) / steps) * (h0 - h1);
    const r = vessel.radius(h);
    t += ((Math.PI * r * r) / (k * Math.sqrt(h))) * ((h0 - h1) / steps);
  }
  return t;
}

/** The outflow constant that makes a full vessel (filled to `litres`) empty in `seconds`. */
export function calibrate(vessel: Vessel, litres: number, seconds: number): number {
  return drainTime(vessel, 1, levelFor(vessel, litres)) / seconds;
}

/** The ideal discharge through an opening of diameter d: a * sqrt(2g), without losses. */
export function idealConstant(diameter: number): number {
  return Math.PI * (diameter / 2) ** 2 * Math.sqrt(2 * GRAVITY);
}

/**
 * A vessel of the same height and capacity whose level falls at a constant rate: Torricelli
 * outflow needs a cross-section proportional to sqrt(h), so the radius grows as h^(1/4).
 */
export function evenFallVessel(height: number, litres: number): Vessel {
  // V(H) = integral of pi c^2 sqrt(h) dh = pi c^2 (2/3) H^(3/2); solve for c.
  const c = Math.sqrt(litres / 1000 / ((Math.PI * 2 * height ** 1.5) / 3));
  return { name: 'Even-falling vessel', height, radius: (h) => c * Math.max(h, 0) ** 0.25 };
}

export interface Clock {
  readonly vessel: Vessel;
  /** Outflow constant k in m^3/s per sqrt(m). */
  readonly k: number;
  /** Litres now in the pot. */
  litres: number;
}

export function agoraClock(litres: number = POT.capacity): Clock {
  return { vessel: agoraPot, k: calibrate(agoraPot, POT.capacity, POT.emptyingTime), litres };
}

/** Advance the clock by dt seconds with the tube open; returns the litres that ran out. */
export function step(clock: Clock, dt: number): number {
  let remaining = dt;
  let out = 0;
  // Small fixed sub-steps keep the integration stable near empty.
  while (remaining > 0 && clock.litres > 0) {
    const h = levelFor(clock.vessel, clock.litres);
    const d = Math.min(remaining, 0.25);
    const flow = clock.k * Math.sqrt(h) * 1000 * d;
    const lost = Math.min(flow, clock.litres);
    clock.litres -= lost;
    out += lost;
    remaining -= d;
    if (clock.litres < 1e-4) clock.litres = 0;
  }
  return out;
}

/** Seconds left until a clock holding `litres` runs dry with the tube open. */
export function secondsLeft(clock: Pick<Clock, 'vessel' | 'k'>, litres: number): number {
  return litres <= 0 ? 0 : drainTime(clock.vessel, clock.k, levelFor(clock.vessel, litres));
}

/**
 * The allotments of Ath. Pol. 67.2 in Kenyon's text: choes for the first and the second speech.
 * Kenyon prints the third limit as one thousand drachmas (Hommel and others emend it).
 */
export const ALLOTMENTS = [
  {
    id: 'over-5000',
    label: 'Private suits over 5,000 drachmas',
    greek: 'ταῖς ὑπὲρ πεντακισχιλίας',
    first: 10,
    second: 3,
  },
  {
    id: 'to-5000',
    label: 'Private suits up to 5,000 drachmas',
    greek: 'ταῖς μέχρι πεντακισχιλίων',
    first: 7,
    second: 2,
  },
  {
    id: 'under-1000',
    label: 'Private suits within 1,000 drachmas',
    greek: 'ταῖς ἐντὸς ᾱ',
    first: 5,
    second: 2,
  },
  {
    id: 'claims',
    label: 'Rival claims (diadikasiai)',
    greek: 'ταῖς διαδικασίαις',
    first: 6,
    second: 0,
  },
] as const;
export type AllotmentId = (typeof ALLOTMENTS)[number]['id'];

/** Young's rate, three minutes to a chous, applied to an allotment. */
export function minutesAtYoungsRate(choes: number): number {
  return choes * 3;
}
