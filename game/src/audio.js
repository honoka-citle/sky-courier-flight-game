// Sound, all synthesised: engine hum tied to throttle, wind with speed,
// chimes for rings and deliveries, a soft thump for landings. Nothing
// starts until the first key or click, and M mutes the lot.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, wind = null, windGain = null;
  let muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engine.start();

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
  }

  function tone(freq, dur, type = 'sine', gain = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    start,
    toggleMute() { muted = !muted; return muted; },
    update(plane, flying) {
      if (!ctx) return;
      const on = flying && !muted;
      engine.frequency.value = 48 + plane.throttle * 74 + (plane.boosting ? 26 : 0);
      engineGain.gain.value += ((on ? 0.028 + plane.throttle * 0.05 : 0) - engineGain.gain.value) * 0.12;
      windGain.gain.value += ((on ? Math.min(0.11, plane.speed / 900) : 0) - windGain.gain.value) * 0.08;
    },
    ring() { tone(880, 0.35, 'sine', 0.18); setTimeout(() => tone(1318, 0.4, 'sine', 0.15), 90); },
    drop() { tone(520, 0.5, 'sine', 0.1, -320); },
    dropHit() { tone(659, 0.3, 'triangle', 0.18); setTimeout(() => tone(988, 0.45, 'triangle', 0.16), 110); },
    dropMiss() { tone(220, 0.5, 'triangle', 0.13, -90); },
    landing() { tone(120, 0.35, 'sine', 0.22, -50); },
    liftoff() { tone(392, 0.4, 'triangle', 0.12, 180); },
    crash() { tone(90, 0.9, 'sawtooth', 0.24, -55); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'triangle', 0.17), i * 150)); },
  };
}
