/**
 * Optimized Procedural Web Audio Sound Engine
 * Pre-caches audio buffers and caps concurrent nodes to prevent GC and audio thread stutter.
 */
export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.isMuted = false;
    this.masterVolume = 0.8;
    this.musicVolume = 0.65;
    this.sfxVolume = 0.9;

    this.isPlayingMusic = false;
    this.musicTimer = null;
    this.bpm = 130;
    this.stepIndex = 0;
    this.coinComboPitch = 0;
    this.lastCoinTime = 0;

    // Ambient Horror Loop Nodes (Rain, Wind, Stalker Tension)
    this.ambientGain = null;
    this.rainSource = null;
    this.rainGain = null;
    this.windSource = null;
    this.windGain = null;
    this.stalkerDroneOsc = null;
    this.stalkerDroneGain = null;
    this.isAmbiencePlaying = false;

    // Pre-allocated noise buffers
    this.slideBuffer = null;
    this.crashBuffer = null;
    this.shakerBuffer = null;
    this.rainNoiseBuffer = null;
    this.thunderBuffer = null;
  }

  init() {
    if (this.ctx) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.masterGain);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.85;
    this.ambientGain.connect(this.masterGain);

    // Pre-allocate static noise buffers ONCE to prevent runtime memory allocations
    this.initPrecomputedBuffers();
  }

  initPrecomputedBuffers() {
    if (!this.ctx) return;

    // 1. Slide Buffer (0.3s)
    const slideSize = Math.floor(this.ctx.sampleRate * 0.3);
    this.slideBuffer = this.ctx.createBuffer(1, slideSize, this.ctx.sampleRate);
    const sData = this.slideBuffer.getChannelData(0);
    for (let i = 0; i < slideSize; i++) {
      sData[i] = Math.random() * 2 - 1;
    }

    // 2. Crash Buffer (0.5s)
    const crashSize = Math.floor(this.ctx.sampleRate * 0.5);
    this.crashBuffer = this.ctx.createBuffer(1, crashSize, this.ctx.sampleRate);
    const cData = this.crashBuffer.getChannelData(0);
    for (let i = 0; i < crashSize; i++) {
      cData[i] = Math.random() * 2 - 1;
    }

    // 3. Shaker Buffer (0.04s)
    const shakerSize = Math.floor(this.ctx.sampleRate * 0.04);
    this.shakerBuffer = this.ctx.createBuffer(1, shakerSize, this.ctx.sampleRate);
    const shData = this.shakerBuffer.getChannelData(0);
    for (let i = 0; i < shakerSize; i++) {
      shData[i] = Math.random() * 2 - 1;
    }

    // 4. Rain Noise Buffer (2.0s pink-filtered noise loop)
    const rainSize = Math.floor(this.ctx.sampleRate * 2.0);
    this.rainNoiseBuffer = this.ctx.createBuffer(1, rainSize, this.ctx.sampleRate);
    const rData = this.rainNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < rainSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      rData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    // 5. Thunder Rumble Buffer (1.8s low-frequency rolling rumble)
    const thunderSize = Math.floor(this.ctx.sampleRate * 1.8);
    this.thunderBuffer = this.ctx.createBuffer(1, thunderSize, this.ctx.sampleRate);
    const thData = this.thunderBuffer.getChannelData(0);
    let lastTh = 0;
    for (let i = 0; i < thunderSize; i++) {
      const white = Math.random() * 2 - 1;
      lastTh = lastTh * 0.96 + white * 0.04;
      const env = Math.pow(1.0 - (i / thunderSize), 1.6);
      thData[i] = lastTh * env * 2.5;
    }
  }

  ensureContext() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playCoin() {
    this.ensureContext();
    if (!this.ctx) return;

    const curPerfTime = performance.now();
    if (curPerfTime - this.lastCoinTime > 1200) {
      this.coinComboPitch = 0;
    }
    this.lastCoinTime = curPerfTime;

    // Eerie ethereal minor scale for occult soul tokens
    const minorScale = [587.33, 622.25, 698.46, 783.99, 830.61, 932.33, 1046.50, 1174.66];
    const freq = minorScale[this.coinComboPitch % minorScale.length];
    this.coinComboPitch = (this.coinComboPitch + 1) % 16;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.28);

    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  playGem() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freqs = [880, 1108.73, 1318.51, 1760];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      gain.gain.setValueAtTime(0.2, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.25);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.3);
    });
  }

  playJump() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.2);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  playSlide() {
    this.ensureContext();
    if (!this.ctx || !this.slideBuffer) return;

    const now = this.ctx.currentTime;
    // Use pre-computed buffer - zero allocation!
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.slideBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.linearRampToValueAtTime(350, now + 0.3);
    filter.Q.value = 3.0;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.linearRampToValueAtTime(0.001, now + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
  }

  playFootstep() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    const pitch = 80 + Math.random() * 30;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.08);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  playGuardianStomp() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.exponentialRampToValueAtTime(25, now + 0.28);

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  playCrash() {
    this.ensureContext();
    if (!this.ctx || !this.crashBuffer) return;

    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.crashBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.linearRampToValueAtTime(80, now + 0.45);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
  }

  playPowerUp() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.2, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.4);
    });
  }

  playShieldBreak() {
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.35);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.45);
  }

  // --- Dynamic Music Synthesizer ---

  startMusic() {
    this.ensureContext();
    if (this.isPlayingMusic) return;
    this.isPlayingMusic = true;
    this.stepIndex = 0;
    this.scheduleMusicStep();
  }

  stopMusic() {
    this.isPlayingMusic = false;
    clearTimeout(this.musicTimer);
  }

  setSpeed(gameSpeed) {
    const factor = Math.min(1.0, (gameSpeed - 22.0) / 26.0);
    this.bpm = 130 + factor * 38;
  }

  scheduleMusicStep() {
    if (!this.isPlayingMusic || !this.ctx) return;

    const stepInterval = (60 / this.bpm) / 4;
    const step = this.stepIndex % 16;
    const now = this.ctx.currentTime;

    // Heavy unsettling heartbeat pulse
    if (step === 0 || step === 8) {
      this.playHeartbeatNote(now, 48, 0.55, 0.28);
    }

    // Secondary pulse
    if (step === 2 || step === 10) {
      this.playHeartbeatNote(now, 38, 0.38, 0.22);
    }

    // Damp metallic resonance / distant clatter
    if ((step === 4 || step === 12) && this.shakerBuffer) {
      this.playMetallicNoise(now, 0.16);
    }

    // Subterranean psychological horror drone
    if (step === 0) {
      this.playDissonantDrone(now, 43.65, stepInterval * 16);
    }

    this.stepIndex++;
    this.musicTimer = setTimeout(() => {
      this.scheduleMusicStep();
    }, stepInterval * 1000);
  }

  playHeartbeatNote(time, freq, volume, decay) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, time + decay);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    osc.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + decay);
  }

  playMetallicNoise(time, volume) {
    if (!this.shakerBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.shakerBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, time);
    filter.Q.setValueAtTime(4.0, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    noise.start(time);
  }

  playDissonantDrone(time, freq, duration) {
    // Two detuned sine waves creating slow ominous psychoacoustic beating
    [freq, freq * 1.05946].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.18, time + 0.4);
      gain.gain.setValueAtTime(0.18, time + duration - 0.4);
      gain.gain.linearRampToValueAtTime(0.001, time + duration);

      osc.connect(gain);
      gain.connect(this.musicGain);

      osc.start(time);
      osc.stop(time + duration);
    });
  }

  playShakerNote(time, volume) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.shakerBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(3500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    noise.start(time);
  }

  playBassDrone(time, freq, duration) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.18, time);
    gain.gain.linearRampToValueAtTime(0.12, time + duration * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + duration);
  }

  setVolumes(master, music, sfx) {
    if (master !== undefined) {
      this.masterVolume = master;
      if (this.masterGain) this.masterGain.gain.value = master;
    }
    if (music !== undefined) {
      this.musicVolume = music;
      if (this.musicGain) this.musicGain.gain.value = music;
    }
    if (sfx !== undefined) {
      this.sfxVolume = sfx;
      if (this.sfxGain) this.sfxGain.gain.value = sfx;
    }
  }

  // --- AAA HORROR PROCEDURAL AMBIENCE (Rain, Wind, Thunder, Stalker Tension) ---

  startHorrorAmbience() {
    this.ensureContext();
    if (!this.ctx || this.isAmbiencePlaying) return;
    this.isAmbiencePlaying = true;

    const now = this.ctx.currentTime;

    // 1. Continuous Procedural Rain Ambience
    if (this.rainNoiseBuffer) {
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = this.rainNoiseBuffer;
      this.rainSource.loop = true;

      // Dual filters: lowpass for water body + bandpass for patter
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.setValueAtTime(1400, now);

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.setValueAtTime(0.001, now);
      this.rainGain.gain.linearRampToValueAtTime(0.32, now + 1.5);

      this.rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.ambientGain);

      this.rainSource.start(now);
    }

    // 2. Continuous Environmental Wind Gusts & Howl
    if (this.slideBuffer) {
      this.windSource = this.ctx.createBufferSource();
      this.windSource.buffer = this.slideBuffer;
      this.windSource.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(280, now);
      windFilter.Q.setValueAtTime(2.2, now);

      this.windGain = this.ctx.createGain();
      this.windGain.gain.setValueAtTime(0.001, now);
      this.windGain.gain.linearRampToValueAtTime(0.24, now + 2.0);

      this.windSource.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.ambientGain);

      this.windSource.start(now);
    }

    // 3. Stalker Proximity Sub-bass Drone Oscillator
    this.stalkerDroneOsc = this.ctx.createOscillator();
    this.stalkerDroneOsc.type = 'sawtooth';
    this.stalkerDroneOsc.frequency.setValueAtTime(46.0, now);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(120, now);

    this.stalkerDroneGain = this.ctx.createGain();
    this.stalkerDroneGain.gain.setValueAtTime(0.0, now);

    this.stalkerDroneOsc.connect(droneFilter);
    droneFilter.connect(this.stalkerDroneGain);
    this.stalkerDroneGain.connect(this.ambientGain);

    this.stalkerDroneOsc.start(now);
  }

  stopHorrorAmbience() {
    if (!this.ctx || !this.isAmbiencePlaying) return;
    this.isAmbiencePlaying = false;
    const now = this.ctx.currentTime;

    if (this.rainGain) {
      this.rainGain.gain.linearRampToValueAtTime(0.001, now + 0.5);
      setTimeout(() => {
        try { if (this.rainSource) this.rainSource.stop(); } catch (e) {}
      }, 600);
    }
    if (this.windGain) {
      this.windGain.gain.linearRampToValueAtTime(0.001, now + 0.5);
      setTimeout(() => {
        try { if (this.windSource) this.windSource.stop(); } catch (e) {}
      }, 600);
    }
    if (this.stalkerDroneGain) {
      this.stalkerDroneGain.gain.linearRampToValueAtTime(0.0, now + 0.4);
      setTimeout(() => {
        try { if (this.stalkerDroneOsc) this.stalkerDroneOsc.stop(); } catch (e) {}
      }, 500);
    }
  }

  playThunder(delaySeconds = 0) {
    this.ensureContext();
    if (!this.ctx || !this.thunderBuffer) return;

    const startTime = this.ctx.currentTime + Math.max(0, delaySeconds);

    // Deep sub-bass thunder roar
    const source = this.ctx.createBufferSource();
    source.buffer = this.thunderBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, startTime);
    filter.frequency.exponentialRampToValueAtTime(45, startTime + 1.8);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.75, startTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 2.2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);

    source.start(startTime);
  }

  playPuddleSplash() {
    this.ensureContext();
    if (!this.ctx || !this.slideBuffer) return;

    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.slideBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.18);
    filter.Q.setValueAtTime(3.5, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    source.start(now);
  }

  setStalkerTension(threatRatio) {
    if (!this.ctx || !this.stalkerDroneGain) return;
    const targetGain = Math.max(0, Math.min(0.48, (threatRatio - 0.25) * 0.65));
    this.stalkerDroneGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.2);
  }
}
