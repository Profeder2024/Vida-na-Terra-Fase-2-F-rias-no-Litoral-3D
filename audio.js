// ============================================================================
// SINTETIZADOR DE ÁUDIO AMBIENTE & EFEITOS — VERSÃO 2.0 (WEB AUDIO API)
// ============================================================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return !this.muted;
  }

  playTone(freq, duration = 0.25, type = "sine", gainVal = 0.12) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCoin() {
    this.playTone(880, 0.12, "triangle", 0.14);
    setTimeout(() => this.playTone(1320, 0.22, "triangle", 0.14), 90);
  }

  playSuccess() {
    this.playTone(523.25, 0.14, "sine", 0.12);
    setTimeout(() => this.playTone(659.25, 0.14, "sine", 0.12), 100);
    setTimeout(() => this.playTone(783.99, 0.25, "sine", 0.14), 200);
  }

  playAlert() {
    this.playTone(320, 0.2, "sawtooth", 0.1);
    setTimeout(() => this.playTone(240, 0.28, "sawtooth", 0.1), 160);
  }

  playWhistle() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2800, now);
    osc.frequency.linearRampToValueAtTime(3200, now + 0.12);
    osc.frequency.linearRampToValueAtTime(2750, now + 0.35);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playSplash() {
    this.playTone(220, 0.3, "triangle", 0.1);
  }
}

const soundFX = new SoundEngine();
