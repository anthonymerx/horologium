/**
 * Water sounds for the court clock. Both files were generated for this page with ElevenLabs
 * sound effects on 2026-12-04 and are committed (public/sounds/NOTICE.txt): modern sounds, not
 * recordings of the ancient pot. The running sound's loudness follows the model's outflow.
 */
import type { KitRuntime } from '../kit/dom.js';

export interface WaterSound {
  pour(): void;
  /** Starts or stops the running water; flow is 0..1 of the full pot's outflow. */
  run(on: boolean, flow?: number): void;
}

export function waterSound(kit: KitRuntime): WaterSound {
  let ctx: AudioContext | null = null;
  let buffers: { running: AudioBuffer; pour: AudioBuffer } | null = null;
  let loading: Promise<void> | null = null;
  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let flow = 1;

  const enabled = () => kit.store.get().sound;
  const volume = () => kit.store.get().volume;

  async function load(): Promise<void> {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') await ctx.resume();
    if (buffers) return;
    const fetchBuffer = async (name: string) => {
      // Relative to the page, so it works under the site's base path.
      const response = await fetch(new URL(`sounds/${name}`, document.baseURI));
      return (ctx as AudioContext).decodeAudioData(await response.arrayBuffer());
    };
    const [running, pour] = await Promise.all([
      fetchBuffer('water-running.mp3'),
      fetchBuffer('water-pour.mp3'),
    ]);
    buffers = { running, pour };
  }

  const ready = () => {
    loading ??= load().catch(() => {
      // No sound is a working page: leave the clock silent if audio cannot start.
      loading = null;
    });
    return loading;
  };

  const level = () => volume() * (0.25 + 0.75 * Math.sqrt(Math.max(0, Math.min(1, flow))));

  function stop(): void {
    source?.stop();
    source = null;
  }

  kit.onApply(() => {
    if (!enabled()) stop();
    else if (gain && ctx) gain.gain.setTargetAtTime(level(), ctx.currentTime, 0.1);
  });

  return {
    pour() {
      if (!enabled()) return;
      void ready().then(() => {
        if (!ctx || !buffers || !enabled()) return;
        const node = ctx.createBufferSource();
        const g = ctx.createGain();
        g.gain.value = volume();
        node.buffer = buffers.pour;
        node.connect(g).connect(ctx.destination);
        node.start();
      });
    },
    run(on, nextFlow) {
      if (nextFlow !== undefined) flow = nextFlow;
      if (!on || !enabled()) {
        stop();
        return;
      }
      if (source) {
        if (gain && ctx) gain.gain.setTargetAtTime(level(), ctx.currentTime, 0.25);
        return;
      }
      void ready().then(() => {
        if (!ctx || !buffers || source || !enabled()) return;
        gain = ctx.createGain();
        gain.gain.value = level();
        source = ctx.createBufferSource();
        source.buffer = buffers.running;
        source.loop = true;
        // Skip the encoder's padding at both ends so the loop has no gap.
        source.loopStart = 0.06;
        source.loopEnd = buffers.running.duration - 0.06;
        source.connect(gain).connect(ctx.destination);
        source.start(0, 0.06);
      });
    },
  };
}
