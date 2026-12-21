// Procedural WebAudio: wind that rises with airspeed, a soft lamp hum,
// gate chimes that climb with the combo, thuds, splashes and a results arpeggio.
// No audio files; everything is oscillators and filtered noise.

export function makeAudio() {
  let ctx = null, master = null, windGain = null, windFilter = null, humOsc = null, humGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    // Wind: looping noise through a bandpass whose gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 480; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(master);
    src.start();
    // Lamp hum: a warm low triangle that brightens with throttle.
    humOsc = ctx.createOscillator();
    humOsc.type = 'triangle'; humOsc.frequency.value = 82;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    humOsc.connect(humGain).connect(master);
    humOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; },
    isMuted() { return muted; },
    flight(speed01, throttle, boosting) {
      if (!ctx) return;
      const t = ctx.currentTime;
      windGain.gain.setTargetAtTime(0.04 + speed01 * 0.3, t, 0.12);
      windFilter.frequency.setTargetAtTime(340 + speed01 * 900, t, 0.15);
      humGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
      humOsc.frequency.setTargetAtTime(74 + throttle * 46 + (boosting ? 26 : 0), t, 0.1);
    },
    silence() {
      if (!ctx) return;
      const t = ctx.currentTime;
      windGain.gain.setTargetAtTime(0, t, 0.2);
      humGain.gain.setTargetAtTime(0, t, 0.2);
    },
    gateChime(combo) {
      const base = 523.25 * Math.pow(2, Math.min(combo, 8) / 12);
      tone(base, 0.5, 'sine', 0.24);
      tone(base * 1.5, 0.65, 'sine', 0.16, null, 0.06);
      tone(base * 2, 0.8, 'triangle', 0.1, null, 0.12);
    },
    orbPickup() { tone(880, 0.3, 'triangle', 0.18, 1320); },
    nearMiss() { tone(300, 0.28, 'sawtooth', 0.05, 900); },
    thud() { tone(90, 0.4, 'sine', 0.4, 45); tone(1400, 0.12, 'square', 0.05, 300); },
    splash() { tone(500, 0.7, 'sine', 0.2, 90); },
    stallWarn() { tone(196, 0.22, 'square', 0.07); tone(196, 0.22, 'square', 0.07, null, 0.3); },
    click() { tone(660, 0.08, 'triangle', 0.12); },
    fanfare(good) {
      const notes = good ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63, 261.63];
      notes.forEach((n, i) => tone(n, 0.9, 'triangle', 0.2, null, i * 0.16));
    },
  };
}
