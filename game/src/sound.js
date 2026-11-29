// Sound, synthesised with WebAudio — no audio files, nothing to download.
// A thud when parts land hard, a wooden knock on collisions, a pop for
// bombs, a chime for wins and a soft click for the toolbar.
export function createSound() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, duration, type, volume, slideTo = null) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  function noise(duration, volume, lowpass = 1200) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  return {
    click() { tone(660, 0.06, 'square', 0.06); },
    place() { tone(240, 0.09, 'triangle', 0.12, 180); },
    knock(strength = 1) { noise(0.08, 0.1 * Math.min(strength, 1), 900); tone(140, 0.07, 'sine', 0.1 * Math.min(strength, 1), 90); },
    thud() { noise(0.16, 0.2, 500); tone(90, 0.16, 'sine', 0.18, 50); },
    bang() { noise(0.5, 0.4, 2400); tone(70, 0.4, 'sine', 0.3, 30); },
    chime() {
      tone(523, 0.18, 'sine', 0.12);
      setTimeout(() => tone(659, 0.18, 'sine', 0.12), 110);
      setTimeout(() => tone(784, 0.3, 'sine', 0.14), 220);
    },
    sad() { tone(320, 0.25, 'sine', 0.1, 180); },
    toggle() { enabled = !enabled; return enabled; },
    get enabled() { return enabled; },
    unlock() { ensure(); },
  };
}
