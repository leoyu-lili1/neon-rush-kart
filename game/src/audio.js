// Sound, synthesised in code with WebAudio: no audio files. An engine hum
// that follows speed, and short bleeps for the countdown, pickups, boosts,
// spins and the finish fanfare. Created on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 30;
      const g2 = ctx.createGain();
      g2.gain.value = 0.4;
      engineOsc.connect(engineGain);
      engineOsc2.connect(g2);
      g2.connect(engineGain);
      engineOsc.start();
      engineOsc2.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type = 'sine', vol = 0.16, slideTo = null) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  function noiseBurst(dur, vol = 0.2) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    } catch { /* ignore */ }
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; },
    engine(speed, boosting) {
      if (!ensure() || muted || !engineOsc) return;
      const f = 55 + Math.abs(speed) * 0.22 + (boosting ? 40 : 0);
      engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
      engineOsc2.frequency.setTargetAtTime(f * 0.5, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(0.045 + Math.abs(speed) * 0.00004, ctx.currentTime, 0.1);
    },
    engineOff() {
      if (engineGain) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    count(final) { blip(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.14); },
    pickup() { blip(660, 0.12, 'sine', 0.18); setTimeout(() => blip(990, 0.16, 'sine', 0.18), 90); },
    boost() { noiseBurst(0.5, 0.22); blip(220, 0.5, 'sawtooth', 0.1, 880); },
    spin() { blip(520, 0.5, 'sawtooth', 0.14, 110); },
    blocked() { blip(1200, 0.14, 'triangle', 0.16); },
    bump() { noiseBurst(0.12, 0.12); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.18), i * 130));
    },
    click() { blip(700, 0.06, 'sine', 0.1); },
  };
}
