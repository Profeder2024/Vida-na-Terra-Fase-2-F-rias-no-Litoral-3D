// ============================================================================
// SINTETIZADOR DE ÁUDIO AMBIENTE (ONDAS DO MAR) & EFEITOS — VERSÃO 2.1
// ============================================================================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.oceanGain = null;
    this.oceanStarted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    if (this.ctx && !this.oceanStarted) {
      this.startOceanAmbience();
    }
  }

  startOceanAmbience() {
    if (!this.ctx || this.oceanStarted) return;
    this.oceanStarted = true;

    // Buffer de 5 segundos de ruído suave (Brown/Pink noise) para simular ondas
    const bufferSize = this.ctx.sampleRate * 5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Filtro passa-baixa para som encorpado de rebentação na areia
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;

    // Oscilador lento (LFO) que faz as ondas irem e virem a cada ~6 segundos
    const lfo = this.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.16;

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.035;

    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = this.muted ? 0 : 0.045;

    lfo.connect(lfoGain);
    lfoGain.connect(this.oceanGain.gain);

    noise.connect(filter);
    filter.connect(this.oceanGain);
    this.oceanGain.connect(this.ctx.destination);

    noise.start(0);
    lfo.start(0);
  }

  updateOceanProximity(zPos) {
    if (!this.oceanGain || !this.ctx) return;
    if (this.muted) {
      this.oceanGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      return;
    }
    // Mais alto perto da água (z < -10), mais suave na avenida (z > 10)
    const closeness = Math.max(0.15, Math.min(1, (-zPos + 20) / 40));
    const targetVol = 0.015 + closeness * 0.055;
    this.oceanGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.4);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.oceanGain && this.ctx) {
      this.oceanGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.2);
    }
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
    this.playTone(190, 0.32, "triangle", 0.12);
  }

  playBounce() {
    this.playTone(340, 0.12, "sine", 0.12);
  }
}

const soundFX = new SoundEngine();
