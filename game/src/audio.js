// Synthesised sound: no audio files, just oscillators and filtered noise.
// Water laps, the cast whistles, a bite splashes, the line sings under tension,
// and a catch lands with a small warm chord. Everything is created lazily on
// the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let reelOsc = null;
  let reelGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startWater();
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startWater() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(3);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(master);
    src.start();
    lfo.start();
  }

  function tone(freq, { type = 'sine', dur = 0.2, gain = 0.15, slide = 0, delay = 0 } = {}) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function splash(size = 1) {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 * size, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.38);
    src.connect(filter).connect(g).connect(master);
    src.start();
    tone(320, { dur: 0.18, gain: 0.05 * size, slide: -180 });
  }

  return {
    unlock: ensure,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    play(event) {
      if (!ctx) return;
      switch (event.type) {
        case 'cast': tone(500, { type: 'triangle', dur: 0.35, gain: 0.06, slide: 700 }); break;
        case 'splash': splash(0.8); break;
        case 'nibble': tone(880, { dur: 0.07, gain: 0.05 }); splash(0.25); break;
        case 'bite': splash(1.3); tone(1180, { type: 'triangle', dur: 0.16, gain: 0.14 }); break;
        case 'hook': tone(220, { type: 'sawtooth', dur: 0.22, gain: 0.07, slide: 260 }); splash(1); break;
        case 'run': tone(160, { type: 'triangle', dur: 0.3, gain: 0.05, slide: -60 }); break;
        case 'jig': tone(660, { dur: 0.08, gain: 0.04, slide: 160 }); break;
        case 'scare': splash(0.7); tone(300, { dur: 0.2, gain: 0.05, slide: -140 }); break;
        case 'snap': tone(1400, { type: 'square', dur: 0.12, gain: 0.08, slide: -1100 }); splash(0.9); break;
        case 'slip': tone(420, { dur: 0.3, gain: 0.06, slide: -220 }); break;
        case 'catch': {
          splash(1.2);
          const base = event.rarity === 'Legendary' ? 392 : 330;
          [0, 4, 7, 12].forEach((semi, i) =>
            tone(base * Math.pow(2, semi / 12), { type: 'triangle', dur: 0.5, gain: 0.11, delay: i * 0.09 }));
          break;
        }
        case 'buy': tone(990, { type: 'triangle', dur: 0.12, gain: 0.09 }); tone(1320, { type: 'triangle', dur: 0.18, gain: 0.09, delay: 0.08 }); break;
        case 'weather': tone(240, { dur: 0.6, gain: 0.04, slide: 90 }); break;
        case 'dawn': [262, 330, 392, 523].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.7, gain: 0.08, delay: i * 0.16 })); break;
        default: break;
      }
    },
    /** The line's singing note while fighting; call every frame, 0 to silence. */
    setTension(tension) {
      if (!ctx) return;
      if (tension <= 0.02) {
        if (reelGain) reelGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        return;
      }
      if (!reelOsc) {
        reelOsc = ctx.createOscillator();
        reelOsc.type = 'triangle';
        reelGain = ctx.createGain();
        reelGain.gain.value = 0;
        reelOsc.connect(reelGain).connect(master);
        reelOsc.start();
      }
      reelOsc.frequency.setTargetAtTime(300 + tension * 900, ctx.currentTime, 0.03);
      reelGain.gain.setTargetAtTime(0.012 + tension * 0.05, ctx.currentTime, 0.03);
    },
  };
}
