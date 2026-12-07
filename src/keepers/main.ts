import '../app/fonts/fonts.css';
import '../kit/tokens.css';
import '../kit/kit.css';
import '../app/style.css';
import './keepers.css';
import { migrateThemeChoice } from '../app/theme-migration.js';
import { motionReduced, startSettings } from '../kit/dom.js';
import { announce, draggable } from '../kit/drag.js';
import { tween } from '../kit/motion.js';
import { mountSettings } from '../kit/panel.js';
import { lineTrack } from '../kit/track.js';
import { kitConfig } from '../kit.config.js';
import { clockMinutesForChoes, drawLevelChart, formatMinutes } from './chart.js';
import {
  ALLOTMENTS,
  type AllotmentId,
  agoraClock,
  agoraPot,
  CHOUS,
  calibrate,
  idealConstant,
  levelFor,
  minutesAtYoungsRate,
  POT,
  secondsLeft,
  step,
} from './model.js';
import { drawPot, MOUTH, OVERFLOW } from './pot.js';
import { GREEK, NOTES } from './reading.js';
import { waterSound } from './sound.js';

const app = document.getElementById('app');
if (!app) throw new Error('missing #app mount point');

type Mode = AllotmentId | 'measured';
const MODES: readonly { id: Mode; label: string; detail: string }[] = [
  ...ALLOTMENTS.map((a) => ({
    id: a.id as Mode,
    label: a.label,
    detail: a.second
      ? `${a.first} choes, then ${a.second} for the second speech`
      : `${a.first} choes, no second speech`,
  })),
  {
    id: 'measured',
    label: 'A public suit on a measured day',
    detail: 'equal water for each side, never stopped',
  },
];
const SPEEDS = [1, 10, 60] as const;

const clock = agoraClock(0);
const firstSecond = clockMinutesForChoes();
const effectiveMm =
  POT.outletDiameter *
  1000 *
  Math.sqrt(
    calibrate(agoraPot, POT.capacity, POT.emptyingTime) / idealConstant(POT.outletDiameter),
  );
const idealMinutes =
  secondsLeft({ vessel: agoraPot, k: idealConstant(POT.outletDiameter) }, POT.capacity) / 60;

const state = {
  mode: 'to-5000' as Mode,
  speech: 'second' as 'first' | 'second',
  poured: 0,
  open: false,
  reading: false,
  spoken: 0,
  lost: 0,
  speed: 10 as (typeof SPEEDS)[number],
  finished: false,
};

function allotted(): number {
  if (state.mode === 'measured') return Number.POSITIVE_INFINITY;
  const a = ALLOTMENTS.find((x) => x.id === state.mode);
  if (!a) return 0;
  return state.speech === 'first' || a.second === 0 ? a.first : a.second;
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

app.innerHTML = `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header keepers-header">
    <div class="header-tools">
      <a class="header-link" href="./">Calendars</a>
      <div id="kit-settings"></div>
    </div>
    <div class="wrap">
      <p class="wordmark wordmark-small"><a href="./">Horologium</a></p>
      <p class="tagline">Time-keepers: working models of ancient clocks</p>
    </div>
  </header>
  <main id="main" class="wrap keepers">
    <section class="bench" aria-labelledby="bench-title">
      <div class="bench-figure">
        <div class="pot-host" id="pot-host"></div>
        <p class="figure-note">Section drawn from the published dimensions of the Agora clepsydra (inventory P 2084, about 400 BCE). A modern working model, not a photograph. The water sounds were generated for this page (modern, not a recording); their loudness follows the model’s outflow, and Settings turns them off.</p>
      </div>
      <div class="bench-panel">
        <h1 id="bench-title">Stop the water for the law</h1>
        <p class="lede">In an Athenian court each speech ran against water leaving a pot. Pour a speech’s allowance, open the bronze tube and take the official’s part: when the clerk reads a law or a deposition, stop the tube, as <cite>Constitution of the Athenians</cite> 67.3 requires.</p>
        <fieldset class="choice-group" id="mode">
          <legend>The case</legend>
          ${MODES.map((m) => `<label><input type="radio" name="mode" value="${m.id}" ${m.id === state.mode ? 'checked' : ''} /><span>${esc(m.label)}<small>${esc(m.detail)}</small></span></label>`).join('')}
        </fieldset>
        <fieldset class="choice-group choice-row" id="speech">
          <legend>The speech</legend>
          <label><input type="radio" name="speech" value="first" /><span>First</span></label>
          <label><input type="radio" name="speech" value="second" checked /><span>Second</span></label>
        </fieldset>
        <div class="actions">
          <button type="button" class="act act-primary" id="pour">Pour the allowance</button>
          <button type="button" class="act" id="tube" aria-pressed="false">Open the tube</button>
          <button type="button" class="act" id="clerk" aria-pressed="false">The clerk reads a law</button>
          <button type="button" class="act act-quiet" id="reset">Empty and start again</button>
        </div>
        <p class="clerk-warning" id="clerk-warning" hidden></p>
        <dl class="readouts">
          <div><dt>In the pot</dt><dd id="r-pot"></dd></div>
          <div><dt>Runs dry in</dt><dd id="r-dry"></dd></div>
          <div><dt>Speaking time used</dt><dd id="r-spoken"></dd></div>
          <div><dt>Lost while the clerk read</dt><dd id="r-lost"></dd></div>
        </dl>
        <fieldset class="choice-group choice-row" id="speed">
          <legend>Clock speed</legend>
          ${SPEEDS.map((s) => `<label><input type="radio" name="speed" value="${s}" ${s === state.speed ? 'checked' : ''} /><span>${s === 1 ? 'Real time' : `×${s}`}</span></label>`).join('')}
        </fieldset>
        <p class="status" id="status" role="status"></p>
      </div>
    </section>

    <section class="essay" aria-labelledby="rate-title">
      <h2 id="rate-title">Three minutes a chous, on average</h2>
      <div class="essay-grid">
        <div class="essay-text">
          <p>Suzanne Young filled the Agora pot to its overflow hole and timed it: 6.44 litres ran out in a mean of six minutes, which she read as three minutes to each of its two choes.</p>
          <p>The rate is not steady. Water leaves faster while it stands high above the tube, so in this model the first chous runs out in <strong>${formatMinutes(firstSecond.first)}</strong> and the second takes <strong>${formatMinutes(firstSecond.second)}</strong>. A speaker given two choes had less than half his time left once half his water was gone.</p>
          <p>The published dimensions agree with the measurement. With a loss-free outflow through a 4 mm opening, the pot would empty in ${formatMinutes(idealMinutes)}; Young’s six minutes needs an effective opening of about ${effectiveMm.toFixed(2)} mm, within her “about 0.004 m”.</p>
          <p>The flaring walls do keep the level itself falling almost evenly: the minute marks inside the drawing are nearly equally spaced. Egyptian outflow clocks used sloping walls in the same way, with a scale for each month; they are the next model on this page.</p>
        </div>
        <figure class="chart-figure" id="chart-host"></figure>
      </div>
    </section>

    <section class="essay" aria-labelledby="table-title">
      <h2 id="table-title">What the law allowed</h2>
      <table class="allotments">
        <caption>Water for each speech in <cite>Constitution of the Athenians</cite> 67.2, and the time it gives at Young’s three minutes a chous</caption>
        <thead><tr><th scope="col">Case</th><th scope="col">First speech</th><th scope="col">Second speech</th><th scope="col">Pots of water, both speeches</th></tr></thead>
        <tbody>
          ${ALLOTMENTS.map(
            (a) =>
              `<tr><th scope="row">${esc(a.label)} <span lang="grc">${a.greek}</span></th><td>${a.first} choes, about ${minutesAtYoungsRate(a.first)} min</td><td>${a.second ? `${a.second} choes, about ${minutesAtYoungsRate(a.second)} min` : 'none'}</td><td>${(a.first + a.second) / 2}</td></tr>`,
          ).join('')}
        </tbody>
      </table>
      <p class="table-note">The Agora pot holds two choes: exactly the second speech of the middle two cases. How larger amounts were poured is not recorded; this model refills the pot whenever it runs dry. Kenyon reads the third limit as one thousand drachmas; Hommel emended it to two thousand.</p>
    </section>

    <section class="essay reading" aria-labelledby="reading-title">
      <h2 id="reading-title">The passage</h2>
      <p class="reading-source"><cite>Constitution of the Athenians</cite> 67.2–4, attributed to Aristotle, as printed by F. G. Kenyon (Oxford, 1920). Square brackets mark letters restored in gaps in the papyrus. The English is new. Select a word for a note.</p>
      <div class="reading-grid">
        <div class="reading-text">
          ${GREEK.map((g) => `<p class="greek" lang="grc"><span class="section-no">${g.section}</span> ${g.html}</p><p class="english"><span class="section-no">${g.section}</span> ${esc(g.english)}</p>`).join('')}
        </div>
        <aside class="note-panel" aria-live="polite" id="note-panel"><p class="note-hint">Select a highlighted Greek word.</p></aside>
      </div>
      <figure class="scan">
        <a href="sources/kenyon-1920-ch67.jpg"><img src="sources/kenyon-1920-ch67.jpg" alt="Kenyon’s printed page with chapter 67, sections 1 to 5, and his apparatus" loading="lazy" width="1200" height="1936" /></a>
        <figcaption>Kenyon’s page, from the Internet Archive scan of the 1920 Oxford edition. Select it to open the full image.</figcaption>
      </figure>
    </section>

    <section class="essay sources" aria-labelledby="sources-title">
      <h2 id="sources-title">Sources and limits</h2>
      <ul>
        <li>The pot: Suzanne Young, “An Athenian Clepsydra”, <cite>Hesperia</cite> 8 (1939) 274–284 (<a href="https://www.ascsa.edu.gr/uploads/media/hesperia/146678.pdf">PDF from the American School</a>). Dimensions p. 274 n. 2; capacity p. 279; the six-minute mean and three minutes a chous p. 281; the Poseideon days, 9 h 28 min to 9 h 34 min of daylight in Athens, p. 281 n. 41.</li>
        <li>The text: F. G. Kenyon, <cite>Aristotelis Atheniensium Respublica</cite> (Oxford, 1920), page image from the <a href="https://archive.org/details/aristotelisathen00aris">Internet Archive</a>.</li>
        <li>The model is modern: the inside follows the published outside profile, the tube sits at the floor, and outflow follows Torricelli’s law with one constant set to Young’s six minutes. The drawing is a section made for this page.</li>
        <li>Sound: two short effects generated with ElevenLabs for this page, a pour and running water. They are modern sounds, not recordings of the ancient pot.</li>
        <li>Not known, and not modelled: how a ten-chous allowance was poured, how long a clerk took to read, and what the measured day’s total was in choes. You decide when the clerk starts and stops.</li>
      </ul>
    </section>
  </main>
  <footer class="site-footer wrap">
    <p>Horologium by Anthony Mercer. Code under the PolyForm Noncommercial licence; <a href="https://github.com/anthonymerx/horologium">source</a>. Generated or drawn material on this page is modern and labelled as such.</p>
  </footer>
`;

migrateThemeChoice();
const kit = startSettings({ ...kitConfig, sound: true });
mountSettings(document.getElementById('kit-settings') as HTMLElement, kit);
const sound = waterSound(kit);

const potHost = document.getElementById('pot-host') as HTMLElement;
const pot = drawPot(clock);
potHost.append(pot.svg);
(document.getElementById('chart-host') as HTMLElement).append(drawLevelChart());

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tubeButton = $<HTMLButtonElement>('tube');
const clerkButton = $<HTMLButtonElement>('clerk');
const pourButton = $<HTMLButtonElement>('pour');
const statusLine = $<HTMLParagraphElement>('status');
const warning = $<HTMLParagraphElement>('clerk-warning');

const say = (text: string) => {
  statusLine.textContent = text;
};

// The official's thumb: drag it onto the tube's mouth to stop the water, or away to open it.
const thumb = draggable(potHost, {
  track: lineTrack({ x: MOUTH.x + 40, y: MOUTH.y }, { x: MOUTH.x + 2, y: MOUTH.y }, 0, 1, 1),
  value: 1,
  label: 'Thumb on the tube',
  space: () => pot.svg,
  knobClass: 'pot-thumb',
  valueText: (v) => (v ? 'on the tube: stopped' : 'off the tube: water running'),
  onInput: (v) => setOpen(v === 0),
});

function setOpen(open: boolean, fromThumb = true): void {
  if (state.mode === 'measured' && !open && state.open) {
    say('On a measured day the official does not stop the tube (67.3). The water keeps running.');
    thumb.set(0);
    return;
  }
  state.open = open;
  if (!fromThumb) thumb.set(open ? 0 : 1);
  tubeButton.textContent = open ? 'Stop the tube' : 'Open the tube';
  sound.run(open && clock.litres > 0, flowNow());
  tubeButton.setAttribute('aria-pressed', String(open));
  if (open && clock.litres <= 0) say('The pot is empty. Pour the allowance first.');
  else say(open ? 'The tube is open: the speaker’s water is running.' : 'The tube is stopped.');
  render();
}

function pourNext(animated: boolean): void {
  const left = allotted() - state.poured;
  if (left <= 0) return;
  const room = (POT.capacity - clock.litres) / CHOUS;
  const choes = Math.min(left, Math.floor(room + 1e-6));
  if (choes <= 0) return;
  const from = clock.litres;
  const to = from + choes * CHOUS;
  state.poured += choes;
  if (animated) sound.pour();
  if (animated && !motionReduced()) {
    // Add the water as it pours, so an open tube keeps draining during the animation.
    let added = 0;
    void tween({
      from: 0,
      to: to - from,
      duration: 700,
      onUpdate: (v) => {
        clock.litres = Math.min(POT.capacity, clock.litres + (v - added));
        added = v;
        render();
      },
    }).then(() => {
      clock.litres = Math.min(POT.capacity, clock.litres + (to - from - added));
      render();
    });
  } else {
    clock.litres = to;
  }
  say(
    `Poured ${choes === 1 ? 'one chous' : `${choes} choes`}${Number.isFinite(allotted()) ? ` (${state.poured} of ${allotted()})` : ''}.`,
  );
  render();
}

function reset(): void {
  state.poured = 0;
  state.spoken = 0;
  state.lost = 0;
  state.finished = false;
  state.reading = false;
  clock.litres = 0;
  setOpen(false, false);
  clerkButton.setAttribute('aria-pressed', 'false');
  clerkButton.textContent = 'The clerk reads a law';
  const second = document.querySelector<HTMLInputElement>('input[name="speech"][value="second"]');
  const noSecond = state.mode === 'claims' || state.mode === 'measured';
  if (second) {
    second.disabled = noSecond;
    if (noSecond && state.speech === 'second') {
      state.speech = 'first';
      (document.querySelector('input[name="speech"][value="first"]') as HTMLInputElement).checked =
        true;
    }
  }
  say(
    state.mode === 'measured'
      ? 'A measured day: each side’s water runs without stopping.'
      : 'The pot is empty.',
  );
  render();
}

const clockText = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function render(): void {
  const choes = clock.litres / CHOUS;
  $('r-pot').textContent = `${clock.litres.toFixed(2)} litres, ${choes.toFixed(2)} choes`;
  $('r-dry').textContent =
    clock.litres > 0
      ? `${clockText(secondsLeft(clock, clock.litres))}${state.open ? '' : ' once opened'}`
      : '—';
  const allowance = allotted();
  $('r-spoken').textContent = Number.isFinite(allowance)
    ? `${clockText(state.spoken)} of about ${minutesAtYoungsRate(allowance)}:00`
    : clockText(state.spoken);
  $('r-lost').textContent = `${state.lost.toFixed(2)} litres`;
  pourButton.disabled = !(
    allotted() - state.poured > 0 && clock.litres <= POT.capacity - CHOUS + 1e-6
  );
  const leaking = state.reading && state.open && clock.litres > 0;
  warning.hidden = !leaking;
  warning.textContent =
    state.mode === 'measured'
      ? 'The clerk is reading and the water runs on: on a measured day that is the speaker’s loss.'
      : 'The clerk is reading and the tube is open: the speaker is losing water. Stop the tube.';
  pot.update(clock.litres, state.open, !state.open && clock.litres > 0);
  thumb.refresh();
}

/** The outflow now as a share of a full pot's: Torricelli, so the square root of the level. */
function flowNow(): number {
  return clock.litres > 0 ? Math.sqrt(levelFor(agoraPot, clock.litres) / OVERFLOW) : 0;
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.25, (now - last) / 1000) * state.speed;
  last = now;
  if (state.open && clock.litres > 0) {
    const out = step(clock, dt);
    if (state.reading) state.lost += out;
    else state.spoken += dt;
    if (clock.litres <= 0) {
      if (allotted() - state.poured > 0) {
        pourNext(false);
        announce('The pot ran dry and was refilled.');
      } else if (!state.finished) {
        state.finished = true;
        say('The water has run out: the speech is over.');
        announce('The water has run out.');
      }
    }
    sound.run(state.open && clock.litres > 0, flowNow());
    render();
  }
  requestAnimationFrame(frame);
}

document.getElementById('mode')?.addEventListener('change', (event) => {
  state.mode = (event.target as HTMLInputElement).value as Mode;
  reset();
});
document.getElementById('speech')?.addEventListener('change', (event) => {
  state.speech = (event.target as HTMLInputElement).value as 'first' | 'second';
  reset();
});
document.getElementById('speed')?.addEventListener('change', (event) => {
  state.speed = Number((event.target as HTMLInputElement).value) as (typeof SPEEDS)[number];
});
pourButton.addEventListener('click', () => pourNext(true));
tubeButton.addEventListener('click', () => setOpen(!state.open, false));
clerkButton.addEventListener('click', () => {
  state.reading = !state.reading;
  clerkButton.setAttribute('aria-pressed', String(state.reading));
  clerkButton.textContent = state.reading ? 'The clerk has finished' : 'The clerk reads a law';
  say(state.reading ? 'The clerk is reading a law.' : 'The clerk has finished reading.');
  render();
});
$('reset').addEventListener('click', reset);

// Word notes for the Greek.
const notePanel = $('note-panel');
document.querySelector('.reading-text')?.addEventListener('click', (event) => {
  const word = (event.target as HTMLElement).closest<HTMLButtonElement>('.word');
  if (!word) return;
  const note = NOTES.find((x) => x.id === word.dataset.note);
  if (!note) return;
  for (const w of document.querySelectorAll('.word[aria-pressed="true"]'))
    w.setAttribute('aria-pressed', 'false');
  word.setAttribute('aria-pressed', 'true');
  notePanel.innerHTML = `<p class="note-word" lang="grc">${note.greek}</p><p>${esc(note.gloss)}</p>`;
});
for (const w of document.querySelectorAll('.word')) w.setAttribute('aria-pressed', 'false');

reset();
requestAnimationFrame(frame);
