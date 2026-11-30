// Emberlight Isle — all sound is synthesized with WebAudio: no audio files, nothing
// to download, nothing that can fail to load. A tiny synth per event.

export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    resume() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() { noise(0.09, 0.5, 900); tone(140, 0.08, 'triangle', 0.35, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    build() { noise(0.12, 0.4, 500); tone(110, 0.14, 'triangle', 0.4, 60); },
    eat() { tone(300, 0.07, 'square', 0.18, 220); tone(420, 0.07, 'square', 0.15, 300); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.35, 70); },
    howl() { tone(520, 0.9, 'sine', 0.22, 260); tone(780, 0.7, 'sine', 0.1, 390); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.3), i * 130)); },
    click() { tone(880, 0.05, 'sine', 0.2); },
    dawn() { tone(392, 0.3, 'sine', 0.2, 523); tone(523, 0.4, 'sine', 0.18, 659); },
  };
}
