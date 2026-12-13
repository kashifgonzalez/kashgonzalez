/**
 * The soft mechanical "tick" the template plays each time a new slide reaches the centre.
 * Synthesised with Web Audio (no audio file). Browsers only allow sound after the visitor
 * has clicked, tapped or pressed a key, so it stays silent until then.
 */

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** Optional room echo (Work page), matched to the template's settings.
 *  mix: echo level · decay: seconds the room rings · tone: 0 dark … 1 bright. */
export type Reverb = { mix: number; decay: number; tone: number };

type Room = { key: string; input: GainNode; recent: number[] };
let shared: Room | null = null;

/** Room impulse: stereo noise that is smoothed more as it fades (so the tail darkens over
 *  time, like a real room), dropping ~60 dB over `decay` with a 4 ms soft start. */
function impulse(c: AudioContext, decay: number, tone: number): AudioBuffer {
  const rate = c.sampleRate;
  const len = Math.max(64, Math.floor(rate * decay));
  const buf = c.createBuffer(2, len, rate);
  const bright = 0.12 + 0.83 * tone;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len;
      smooth += bright * (1 - 0.8 * x) * (Math.random() * 2 - 1 - smooth);
      d[i] = smooth * Math.exp(-6.9 * x) * Math.min(1, i / (rate * 0.004));
    }
  }
  return buf;
}

/** Shared echo chain: 18 ms pre-delay → room → low cut at 260 Hz (keeps the tail clean). */
function roomFor(c: AudioContext, decay: number, tone: number): Room {
  const key = decay.toFixed(2) + "|" + tone.toFixed(2);
  if (shared && shared.input.context === c && shared.key === key) return shared;
  const input = c.createGain();
  const pre = c.createDelay(0.1);
  pre.delayTime.value = 0.018;
  const conv = c.createConvolver();
  conv.buffer = impulse(c, decay, tone);
  const lowCut = c.createBiquadFilter();
  lowCut.type = "highpass";
  lowCut.frequency.value = 260;
  input.connect(pre).connect(conv).connect(lowCut).connect(c.destination);
  shared = { key, input, recent: [] };
  return shared;
}

/**
 * Call from click / tap / key handlers. Starting the browser's audio engine takes ~200 ms, so
 * where the browser allows it (Chrome, Edge, Firefox: any earlier interaction counts) it's
 * started just after the screen has updated, keeping that first interaction instant. Safari
 * only allows sound to start inside the gesture itself, so there it starts right away.
 */
let unlockQueued = false;
export function unlockAudioSoon(reverb?: Reverb) {
  if (typeof window === "undefined") return;
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return;
  }
  if (typeof window.requestIdleCallback !== "function") {
    unlockAudio();
    return;
  }
  if (unlockQueued) return;
  unlockQueued = true;
  requestAnimationFrame(() =>
    setTimeout(() => {
      unlockQueued = false;
      const c = unlockAudio();
      // Build the room echo now too, rather than on the first tick.
      if (c && reverb && reverb.mix > 0.001) {
        window.requestIdleCallback(() => roomFor(c, Math.min(8, Math.max(0.2, reverb.decay)), Math.min(1, Math.max(0, reverb.tone))));
      }
    }, 0),
  );
}

export function unlockAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Which click to play: "tick" = the homepage click; "knock" = the shorter, brighter
 *  wooden knock tuned to match the template's Work page (≈15 ms, centred on 2.1 kHz). */
export type Voice = "tick" | "knock";

export function playTick(volume = 0.5, reverb?: Reverb, voice: Voice = "tick") {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + 0.002;
  const pitch = 0.96 + Math.random() * 0.08;
  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(ctx.destination);
  if (reverb && reverb.mix > 0.001) {
    const decay = Math.min(8, Math.max(0.2, reverb.decay));
    const room = roomFor(ctx, decay, Math.min(1, Math.max(0, reverb.tone)));
    // Fast scrolling: the more ticks still ringing, the quieter each one's echo, so the
    // tail never builds into a wash.
    room.recent = room.recent.filter((h) => h > t - decay * 0.5 && h <= t);
    room.recent.push(t);
    const send = ctx.createGain();
    send.gain.value = (reverb.mix * 3.5) / room.recent.length ** 0.65;
    out.connect(send).connect(room.input);
  }

  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    const len = Math.floor(ctx.sampleRate * 0.05);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  if (voice === "knock") {
    knock(ctx, out, t, 0.94 + Math.random() * 0.12);
    return;
  }

  // click
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 4200 * pitch;
  bp.Q.value = 1.6;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 1200;
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(1e-4, t);
  g1.gain.exponentialRampToValueAtTime(0.9, t + 0.0012);
  g1.gain.exponentialRampToValueAtTime(1e-4, t + 0.022);
  src.connect(bp).connect(hp).connect(g1).connect(out);
  src.start(t);
  src.stop(t + 0.04);

  // ping
  const s = ctx.createOscillator();
  s.type = "sine";
  s.frequency.setValueAtTime(2300 * pitch, t);
  s.frequency.exponentialRampToValueAtTime(1250 * pitch, t + 0.028);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(1e-4, t);
  g2.gain.exponentialRampToValueAtTime(0.32, t + 0.0015);
  g2.gain.exponentialRampToValueAtTime(1e-4, t + 0.045);
  s.connect(g2).connect(out);
  s.start(t);
  s.stop(t + 0.06);

  // body
  const b = ctx.createOscillator();
  b.type = "triangle";
  b.frequency.setValueAtTime(190 * pitch, t);
  b.frequency.exponentialRampToValueAtTime(110, t + 0.03);
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(1e-4, t);
  g3.gain.exponentialRampToValueAtTime(0.22, t + 0.002);
  g3.gain.exponentialRampToValueAtTime(1e-4, t + 0.035);
  b.connect(g3).connect(out);
  b.start(t);
  b.stop(t + 0.05);
}

/** Short bright knock: two filtered noise bursts plus two fast-fading tones, and a faint
 *  rattle 12 ms later. Shaped by measuring the template's sound (pitch, loudness over time,
 *  tone balance), not by copying it. */
function knock(c: AudioContext, out: AudioNode, t: number, pitch: number) {
  const burst = (at: number, freq: number, q: number, peak: number, len: number) => {
    const src = c.createBufferSource();
    src.buffer = noise;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq * pitch;
    bp.Q.value = q;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 300;
    const g = c.createGain();
    g.gain.setValueAtTime(1e-4, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.0004);
    g.gain.exponentialRampToValueAtTime(1e-4, at + len);
    src.connect(bp).connect(hp).connect(g).connect(out);
    src.start(at);
    src.stop(at + len + 0.005);
  };
  const tone = (freq: number, peak: number, len: number) => {
    const o = c.createOscillator();
    o.frequency.value = freq * pitch;
    const g = c.createGain();
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.0005);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len + 0.01);
  };
  burst(t, 2150, 1.6, 0.9, 0.016); // main crack
  burst(t, 1250, 0.9, 0.4, 0.009); // lower wood
  burst(t + 0.012, 1900, 0.9, 0.08, 0.016); // faint rattle
  tone(2110, 0.35, 0.022); // ring
  tone(2620, 0.1, 0.02);
}

/**
 * Cinematic opening sound (≈2.4 s) for when the homepage carousel opens: an airy whoosh
 * that swells and falls in pitch, landing on a warm low boom with a rumbling tail.
 * Built in code and tuned against measurements of the template's opening sound
 * (loudness every 0.25 s and tone balance), not copied from it.
 * Like the clicks, it only plays once the visitor has clicked or tapped on the site.
 */
/**
 * One-off interface click (e.g. opening the menu). Called from the click itself, which lets the
 * browser start sound. Where it can, the sound engine starts just after the screen updates, so
 * the menu still opens instantly on the very first click; Safari starts it straight away.
 */
export function playUiTick(volume = 0.45, reverb?: Reverb, voice: Voice = "knock") {
  if (typeof window === "undefined") return;
  const go = () => {
    const c = unlockAudio();
    if (!c) return;
    if (c.state === "running") playTick(volume, reverb, voice);
    else c.resume().then(() => playTick(volume, reverb, voice), () => {});
  };
  if (ctx || typeof window.requestIdleCallback !== "function") go();
  else requestAnimationFrame(() => setTimeout(go, 0));
}

export function playIntro(volume = 0.3) {
  const c = unlockAudio();
  if (!c || c.state !== "running") return;
  const t0 = c.currentTime + 0.02;
  const hit = t0 + 0.7; // the boom lands as the cards finish growing
  const end = t0 + 2.4;
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(c.destination);

  // Stereo noise (different per ear), pre-softened so it sounds like air, not hiss.
  // Shared by the whoosh and the rumble.
  const len = Math.floor(c.sampleRate * 2.6);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let soft = 0;
    for (let i = 0; i < len; i++) {
      soft = 0.6 * soft + 0.4 * (Math.random() * 2 - 1);
      d[i] = soft * 2.2;
    }
  }
  const swell = (g: GainNode, start: number, peak: number, floor: number, fade: number) => {
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setValueAtTime(1e-4, start);
    g.gain.exponentialRampToValueAtTime(peak, hit);
    g.gain.exponentialRampToValueAtTime(peak * floor, hit + fade);
    g.gain.linearRampToValueAtTime(0, end);
  };

  // Whoosh: filtered air rising out of silence, its pitch sweeping down into the hit.
  {
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.4; // narrower = smoother, more of a swell than static
    bp.frequency.setValueAtTime(1000, t0);
    bp.frequency.exponentialRampToValueAtTime(600, t0 + 0.55);
    bp.frequency.exponentialRampToValueAtTime(300, t0 + 1.5);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2200;
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setValueAtTime(0.75 * 0.06, t0 + 0.1);
    g.gain.exponentialRampToValueAtTime(0.75, t0 + 0.55);
    g.gain.exponentialRampToValueAtTime(1e-4, t0 + 1.5);
    src.connect(bp).connect(lp).connect(g).connect(out);
    src.start(t0);
    src.stop(end);
  }

  // A soft tone gliding down under the whoosh, so the swell has a pitch to it.
  {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(180, t0 + 0.1);
    o.frequency.exponentialRampToValueAtTime(95, hit);
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setValueAtTime(1e-4, t0 + 0.1);
    g.gain.exponentialRampToValueAtTime(0.05, hit - 0.05);
    g.gain.exponentialRampToValueAtTime(1e-4, hit + 0.25);
    o.connect(g).connect(out);
    o.start(t0 + 0.1);
    o.stop(hit + 0.3);
  }

  // Boom: three low tones gliding downward (body, warmth, sub).
  const tones: [number, number, number, number, number][] = [
    // [start Hz, end Hz, level, swell-in seconds, fade seconds]
    [200, 125, 0.34, 0.5, 1.6],
    [310, 240, 0.14, 0.45, 1.2],
    [60, 42, 0.32, 0.3, 1.6],
  ];
  for (const [f0, f1, level, rise, fade] of tones) {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(f0, hit - rise);
    o.frequency.exponentialRampToValueAtTime(f1, hit + fade * 0.7);
    const g = c.createGain();
    swell(g, hit - rise, level, 0.025, fade);
    o.connect(g).connect(out);
    o.start(hit - rise);
    o.stop(end);
  }

  // Punch: a fast pitch drop (like a big kick drum), gently saturated for weight.
  {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(140, hit);
    o.frequency.exponentialRampToValueAtTime(42, hit + 0.18);
    const g = c.createGain();
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.setValueAtTime(1e-4, hit - 0.004);
    g.gain.exponentialRampToValueAtTime(0.55, hit + 0.004);
    g.gain.exponentialRampToValueAtTime(1e-4, hit + 0.9);
    const warm = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(2.2 * (i / 511.5 - 1)) / Math.tanh(2.2);
    warm.curve = curve;
    o.connect(g).connect(warm).connect(out);
    o.start(hit - 0.005);
    o.stop(hit + 0.95);
  }

  // Rumble: low filtered noise that darkens as it fades.
  {
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(600, hit);
    lp.frequency.exponentialRampToValueAtTime(250, hit + 1.6);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 40;
    const g = c.createGain();
    swell(g, hit - 0.45, 0.9, 0.025, 1.6);
    src.connect(lp).connect(hp).connect(g).connect(out);
    src.start(hit - 0.45);
    src.stop(end);
  }
}
