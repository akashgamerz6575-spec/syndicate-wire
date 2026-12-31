import type { AudioCue } from '../domain/types.ts';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastDriftAt = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal: number, slideTo?: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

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
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playCues(cues: AudioCue[]): void {
    if (this.muted || cues.length === 0) return;
    const nowMs = performance.now();

    for (const cue of cues) {
      switch (cue) {
        case 'DRIFT':
          if (nowMs - this.lastDriftAt > 160) {
            this.lastDriftAt = nowMs;
            this.tone(420, 0.12, 'sawtooth', 0.035, 310);
          }
          break;
        case 'SIREN_PULSE':
          this.tone(680, 0.22, 'triangle', 0.04, 920);
          break;
        case 'SCANNER_CHIRP':
          this.tone(1320, 0.06, 'square', 0.025, 980);
          break;
        case 'CONTRACT_OK':
          this.tone(523.25, 0.12, 'triangle', 0.06, 783.99);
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
