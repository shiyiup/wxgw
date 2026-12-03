/**
 * 纯算法 Web Audio 木作与檐角风铃声景引擎
 * 实时合成：非谐波金属频谱铜风铃、硬木凿榫声、穿廊松风与深沉古刹木磬
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp } from '../core/theme';

export interface WoodSoundLevels {
  chime: number;
  wood: number;
  breeze: number;
  bell: number;
}

export class WoodAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private running = false;

  private levels: WoodSoundLevels = {
    chime: 0.58,
    wood: 0.36,
    breeze: 0.42,
    bell: 0.28,
  };

  private timers: number[] = [];

  constructor() {
    registerScopeCleanup(() => {
      this.stop();
      if (this.ctx) {
        void this.ctx.close();
        this.ctx = null;
      }
    });
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setLevel(key: keyof WoodSoundLevels, value: number): void {
    this.levels[key] = clamp(value, 0, 1);
    if (this.ctx && this.breezeGain && key === 'breeze') {
      this.breezeGain.gain.setTargetAtTime(this.levels.breeze * 0.32, this.ctx.currentTime, 0.2);
    }
  }

  public async toggle(): Promise<boolean> {
    if (!this.running) {
      await this.start();
      return true;
    }
    this.stop();
    return false;
  }

  public async start(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.ctx.destination);

      // 穿廊松风（滤波噪声）
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        b0 = 0.985 * b0 + (Math.random() * 2 - 1) * 0.08;
        data[i] = b0;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.9;

      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = this.levels.breeze * 0.32;
      src.connect(filter);
      filter.connect(this.breezeGain);
      this.breezeGain.connect(this.master);
      src.start();
    }

    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.master?.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.3);
    this.running = true;

    this.scheduleChime();
    this.scheduleWoodKnock();
    this.scheduleBell();
  }

  public stop(): void {
    this.running = false;
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
    }
  }

  /** 榫卯咬合时触发一次清脆硬木入卯声 */
  public playFitClick(): void {
    if (!this.ctx || !this.master || !this.running) return;
    this.triggerWoodPulse(480, 0.24);
  }

  private scheduleChime(): void {
    if (!this.running) return;
    const id = window.setTimeout(() => {
      if (this.running && this.levels.chime > 0.05) {
        this.triggerCopperChime();
      }
      this.scheduleChime();
    }, 1600 + Math.random() * 3200);
    this.timers.push(id);
  }

  /** 非谐波金属钟频谱模拟古阁檐角铜风铃 */
  private triggerCopperChime(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const baseFreqs = [880, 1046.5, 1174.6, 1318.5, 1567.9];
    const f0 = baseFreqs[Math.floor(Math.random() * baseFreqs.length)];
    const ratios = [1, 2.04, 2.76, 4.12];

    ratios.forEach((r, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * r, now);
      const amp = (0.14 / (idx + 1)) * this.levels.chime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 - idx * 0.4);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 2.7);
    });
  }

  private scheduleWoodKnock(): void {
    if (!this.running) return;
    const id = window.setTimeout(() => {
      if (this.running && this.levels.wood > 0.05) {
        this.triggerWoodPulse(320 + Math.random() * 190, this.levels.wood * 0.22);
      }
      this.scheduleWoodKnock();
    }, 950 + Math.random() * 2100);
    this.timers.push(id);
  }

  private triggerWoodPulse(freq: number, amp: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.06);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  private scheduleBell(): void {
    if (!this.running) return;
    const id = window.setTimeout(() => {
      if (this.running && this.levels.bell > 0.05 && this.ctx && this.master) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(196, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(this.levels.bell * 0.24, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now);
        osc.stop(now + 4.5);
      }
      this.scheduleBell();
    }, 4500 + Math.random() * 4800);
    this.timers.push(id);
  }
}
