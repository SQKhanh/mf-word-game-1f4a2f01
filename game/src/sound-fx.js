// Procedural Web Audio soundscape for LIGHTKEEPER (zero external audio files).

/** Create a lightweight maritime chime & sonar Web Audio synthesizer. */
export function createSoundFx() {
  let ctx = null;
  let muted = false;

  function audio() {
    if (muted || typeof window === 'undefined') return null;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function ping(freq, dur, wave = 'sine', peak = 0.06, delay = 0) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + delay;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    isMuted: () => muted,
    setMuted: (val) => { muted = Boolean(val); },
    playHexPick: (stepIndex = 0) => ping(360 + stepIndex * 42, 0.07, 'triangle', 0.045),
    playBeamCast: () => {
      ping(440, 0.12, 'triangle', 0.065, 0);
      ping(554.37, 0.16, 'sine', 0.055, 0.05);
    },
    playEchoBurst: () => {
      ping(523.25, 0.16, 'sine', 0.075, 0);
      ping(659.25, 0.18, 'triangle', 0.07, 0.06);
      ping(783.99, 0.25, 'sine', 0.075, 0.12);
    },
    playInvalid: () => {
      ping(175, 0.09, 'sawtooth', 0.045, 0);
      ping(145, 0.1, 'sawtooth', 0.035, 0.06);
    },
    playVictory: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => ping(f, 0.28, 'triangle', 0.07, i * 0.09));
    },
  };
}
