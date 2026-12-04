// Procedural Web Audio soundscape for tactile letterpress feedback (zero external files).

/** Create a lightweight mechanical press sound engine with mute support. */
export function createPressAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted: () => muted,
    setMuted: (next) => {
      muted = Boolean(next);
    },
    playSelect: () => {
      tone(420, 0.05, 'triangle', 0.045);
    },
    playSlugFlip: () => {
      tone(340, 0.05, 'sine', 0.05, 0);
      tone(520, 0.06, 'sine', 0.05, 0.04);
    },
    playStampThump: () => {
      tone(150, 0.09, 'triangle', 0.12, 0);
      tone(290, 0.06, 'sine', 0.05, 0.02);
    },
    playRejectRattle: () => {
      tone(160, 0.08, 'sawtooth', 0.05, 0);
      tone(130, 0.09, 'sawtooth', 0.04, 0.06);
    },
    playProofApproved: () => {
      tone(440, 0.11, 'triangle', 0.07, 0);
      tone(554.37, 0.12, 'triangle', 0.07, 0.07);
      tone(659.25, 0.18, 'triangle', 0.08, 0.14);
    },
    playEditionFanfare: () => {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => tone(n, 0.22, 'triangle', 0.075, idx * 0.09));
    },
  };
}
