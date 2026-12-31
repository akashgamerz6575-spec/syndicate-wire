import type { AudioCue } from '../domain/types.ts';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private skidGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private muted = false;
  private lastDriftAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish tilt for natural rain & tire noise
      lastOut = (lastOut + 0.06 * white) / 1.06;
      data[i] = lastOut * 2.8 + white * 0.25;
    }
    return buffer;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.9;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Continuous dual-oscillator RPM engine loop
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const eGain = ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.value = 52;
      oscB.frequency.value = 104;

      filter.type = 'lowpass';
      filter.frequency.value = 220;
      filter.Q.value = 2.2;

      eGain.gain.value = 0;

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(eGain);
      eGain.connect(master);
      oscA.start();
      oscB.start();

      this.engineOscA = oscA;
      this.engineOscB = oscB;
      this.engineFilter = filter;
      this.engineGain = eGain;

      // Continuous filtered-noise loops: rain ambience + tire skid friction
      const noiseBuf = this.createNoiseBuffer(ctx, 2);

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1550;
      rainFilter.Q.value = 0.65;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.025;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      this.rainGain = rainGain;

      const skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuf;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 980;
      skidFilter.Q.value = 3.2;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();
      this.skidGain = skidGain;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateContinuous(
    inVehicle: boolean,
    speedPx: number,
    isTurbo: boolean,
    drifting: boolean,
  ): void {
    if (this.muted) return;
    // Do not auto-boot AudioContext until user actually moves/interacts
    if (!this.ctx && speedPx < 5) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.engineOscA || !this.engineOscB || !this.engineFilter || !this.engineGain) {
      return;
    }

    const now = ctx.currentTime;
    const speedRatio = Math.min(1, speedPx / 540);

    if (inVehicle) {
      const baseHz = 48 + speedRatio * 96 + (isTurbo ? 24 : 0);
      this.engineOscA.frequency.setTargetAtTime(baseHz, now, 0.05);
      this.engineOscB.frequency.setTargetAtTime(baseHz * 1.98, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(
        220 + speedRatio * 680 + (isTurbo ? 340 : 0),
        now,
        0.05,
      );
      this.engineGain.gain.setTargetAtTime(0.03 + speedRatio * 0.045, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }

    if (this.skidGain) {
      const skidVol = inVehicle && drifting && speedPx > 85 ? 0.045 : 0;
      this.skidGain.gain.setTargetAtTime(skidVol, now, 0.04);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.025, now, 0.1);
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    slideTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playCues(cues: AudioCue[]): void {
    if (this.muted || cues.length === 0) return;
    const nowMs = performance.now();

    for (const cue of cues) {
      switch (cue) {
        case 'DRIFT':
          if (nowMs - this.lastDriftAt > 180) {
            this.lastDriftAt = nowMs;
            this.tone(360, 0.09, 'triangle', 0.015, 290);
          }
          break;
        case 'IMPACT':
          this.tone(125, 0.16, 'sawtooth', 0.08, 42);
          break;
        case 'SIREN_PULSE':
          this.tone(660, 0.24, 'triangle', 0.038, 910);
          break;
        case 'SCANNER_CHIRP':
          this.tone(1320, 0.05, 'square', 0.02, 980);
          break;
        case 'CONTRACT_OK':
          this.tone(523.25, 0.14, 'triangle', 0.06, 783.99);
          break;
        case 'BRIBE_OK':
          this.tone(392, 0.14, 'sine', 0.05, 587.33);
          break;
        case 'HACK_TICK':
          this.tone(880, 0.04, 'square', 0.02);
          break;
        case 'BUSTED':
          this.tone(240, 0.45, 'sawtooth', 0.07, 75);
          break;
      }
    }
  }
}
