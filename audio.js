// ============================================================================
// SINTETIZADOR DE ÁUDIO & EFEITOS SONOROS — VERSÃO 3.0
// ============================================================================
class SoundEffects {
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
    try {
      const bufferSize = this.ctx.sampleRate * 3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.4;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 360;

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 170;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      this.oceanGain = this.ctx.createGain();
      this.oceanGain.gain.value = 0.055;

      noise.connect(filter);
      filter.connect(this.oceanGain);
      this.oceanGain.connect(this.ctx.destination);

      noise.start();
      lfo.start();
      this.oceanStarted = true;
    } catch (e) {
      console.warn("Áudio ambiente indisponível:", e);
    }
  }

  updateOceanProximity(playerZ) {
    if (!this.oceanGain || this.muted || !this.ctx) return;
    const distToWater = Math.max(0, playerZ - (-22));
    const vol = Math.max(0.015, Math.min(0.1, 0.1 - distToWater * 0.002));
    this.oceanGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.2);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.oceanGain && this.ctx) {
      this.oceanGain.gain.setTargetAtTime(this.muted ? 0 : 0.055, this.ctx.currentTime, 0.1);
    }
    return !this.muted;
  }

  playTone(freq, type = "sine", duration = 0.18, vol = 0.11) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playCoin() {
    this.playTone(987, "sine", 0.1, 0.1);
    setTimeout(() => this.playTone(1318, "sine", 0.22, 0.1), 80);
  }

  playSuccess() {
    this.playTone(523, "triangle", 0.12, 0.11);
    setTimeout(() => this.playTone(659, "triangle", 0.12, 0.11), 90);
    setTimeout(() => this.playTone(784, "triangle", 0.24, 0.12), 180);
  }

  playEngineRev() {
    this.playTone(95, "sawtooth", 0.35, 0.13);
    setTimeout(() => this.playTone(155, "sawtooth", 0.42, 0.13), 120);
  }

  playHorn() {
    this.playTone(440, "sawtooth", 0.14, 0.1);
    setTimeout(() => this.playTone(554, "sawtooth", 0.22, 0.1), 130);
  }

  playRadarFlash() {
    this.playTone(920, "square", 0.12, 0.12);
    setTimeout(() => this.playTone(460, "square", 0.26, 0.12), 130);
  }
}

const soundFX = new SoundEffects();
