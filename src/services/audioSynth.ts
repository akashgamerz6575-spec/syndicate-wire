import type { AudioCue } from '../domain/types.ts';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private skidGain: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private lastDriftAt = 0;
  private rpm = 900;
  private gear = 1;
  private wasAccelerating = false;
  private wasTurbo = false;
  private overrunBurstsLeft = 0;
  private nextOverrunAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public getGear(): number {
    return this.gear;
  }

  public getRpm(): number {
    return Math.round(this.rpm);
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

      // Multi-harmonic 4-cylinder/V6 engine core
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const eGain = ctx.createGain();

      oscA.type = 'sawtooth';
      oscB.type = 'triangle';
      oscA.frequency.value = 34;
      oscB.frequency.value = 68;

      filter.type = 'lowpass';
      filter.frequency.value = 220;
      filter.Q.value = 2.4;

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

      const noiseBuf = this.createNoiseBuffer(ctx, 2);
      this.noiseBuffer = noiseBuf;

      // Gentle coastal harbor breeze ambience (380 Hz low-mid)
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = noiseBuf;
      breezeSrc.loop = true;
      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'bandpass';
      breezeFilter.frequency.value = 380;
      breezeFilter.Q.value = 0.7;
      const bGain = ctx.createGain();
      bGain.gain.value = 0.015;
      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(bGain);
      bGain.connect(master);
      breezeSrc.start();
      this.breezeGain = bGain;

      // Tire skid friction loop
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

  private triggerExhaustPop(intensity = 1): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || this.muted) return;

    const dur = 0.045 + Math.random() * 0.045;
    const len = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650 + Math.random() * 680;
    filter.Q.value = 3.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 * intensity, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  private triggerTurboBlowoff(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.noiseBuffer || this.muted) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.18);
    filter.Q.value = 4.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.19);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    src.stop(ctx.currentTime + 0.2);
  }

  public updateContinuous(
    inVehicle: boolean,
    speedPx: number,
    isAccelerating: boolean,
    isTurbo: boolean,
    drifting: boolean,
    dt: number,
  ): void {
    if (this.muted) return;
    if (!this.ctx && !isAccelerating && speedPx < 5) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.engineOscA || !this.engineOscB || !this.engineFilter || !this.engineGain) {
      return;
    }

    const nowMs = performance.now();

    if (inVehicle) {
      // Multi-gear RPM calculation (gears 1..4)
      const gearRatios = [3.2, 2.1, 1.45, 1.05];
      const ratio = gearRatios[this.gear - 1] ?? 1.05;
      const wheelRpm = 900 + speedPx * 13.5 * ratio;
      const loadTarget = isAccelerating
        ? Math.min(6800, wheelRpm + (isTurbo ? 950 : 520))
        : Math.max(850, wheelRpm - 350);

      const lerpRate = isAccelerating ? 7.5 : 4.2;
      this.rpm += (loadTarget - this.rpm) * Math.min(1, lerpRate * dt);

      // Automatic gear shifts with RPM drop + crisp exhaust pop
      if (this.rpm > 6200 && this.gear < 4) {
        this.gear += 1;
        this.rpm *= 0.64;
        this.triggerExhaustPop(0.85);
      } else if (this.rpm < 2200 && this.gear > 1 && speedPx < 240) {
        this.gear -= 1;
        this.rpm = Math.min(5400, this.rpm * 1.42);
      }

      // Detect throttle lift-off -> fire overrun exhaust crackles + turbo blow-off
      if (this.wasAccelerating && !isAccelerating && this.rpm > 2400) {
        this.overrunBurstsLeft = 2 + Math.floor(Math.random() * 3);
        this.nextOverrunAt = nowMs + 25;
      }
      if (this.wasTurbo && !isTurbo && speedPx > 120) {
        this.triggerTurboBlowoff();
      }
      if (this.overrunBurstsLeft > 0 && nowMs >= this.nextOverrunAt) {
        this.triggerExhaustPop(0.75 + Math.random() * 0.45);
        this.overrunBurstsLeft -= 1;
        this.nextOverrunAt = nowMs + 48 + Math.random() * 65;
      }

      this.wasAccelerating = isAccelerating;
      this.wasTurbo = isTurbo;

      const fundHz = (this.rpm / 60) * 2.2;
      const now = ctx.currentTime;
      this.engineOscA.frequency.setTargetAtTime(fundHz, now, 0.035);
      this.engineOscB.frequency.setTargetAtTime(fundHz * 1.5, now, 0.035);

      // Throttle load opens filter dramatically; lifting off closes it for burble
      const filterHz =
        160 +
        (this.rpm / 6800) * 720 +
        (isAccelerating ? 480 : 0) +
        (isTurbo ? 320 : 0);
      this.engineFilter.frequency.setTargetAtTime(filterHz, now, 0.045);

      const vol = 0.025 + (this.rpm / 6800) * 0.04 + (isAccelerating ? 0.015 : 0);
      this.engineGain.gain.setTargetAtTime(vol, now, 0.05);
    } else {
      this.rpm = 850;
      this.gear = 1;
      this.wasAccelerating = false;
      this.wasTurbo = false;
      this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }

    if (this.skidGain) {
      const skidVol = inVehicle && drifting && speedPx > 75 ? 0.045 : 0;
      this.skidGain.gain.setTargetAtTime(skidVol, ctx.currentTime, 0.04);
    }
    if (this.breezeGain) {
      this.breezeGain.gain.setTargetAtTime(0.015, ctx.currentTime, 0.1);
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
          }
          break;
        case 'IMPACT':
          this.tone(115, 0.18, 'sawtooth', 0.09, 38);
          this.triggerExhaustPop(0.9);
          break;
        case 'SIREN_PULSE':
          this.tone(660, 0.24, 'triangle', 0.036, 910);
          break;
        case 'SCANNER_CHIRP':
          this.tone(1320, 0.05, 'square', 0.018, 980);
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
