/**
 * 纯算法 Web Audio 深海鲸歌、暗流压强与主动声呐回波声景引擎
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp } from '../core/theme';

export interface AbyssSoundLevels {
  whale: number;
  rumble: number;
  ping: number;
}

export class AbyssAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;

  private running = false;
  private levels: AbyssSoundLevels = { whale: 0.62, rumble: 0.48, ping: 0.4 };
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

  public setLevel(key: keyof AbyssSoundLevels, value: number): void {
    this.levels[key] = clamp(value, 0, 1);
    if (this.ctx && this.rumbleGain && key === 'rumble') {
      this.rumbleGain.gain.setTargetAtTime(this.levels.rumble * 0.45, this.ctx.currentTime, 0.25);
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
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.master = master;

      // 深海长尾回声延迟网络
      const delay = ctx.createDelay(1.5);
      delay.delayTime.value = 0.58;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.42;
      delay.connect(feedback);
      feedback.connect(delay);
      delay.connect(master);
      this.delayNode = delay;

      // 极渊低频暗流（低通粉红噪声）
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let acc = 0;
      for (let i = 0; i < len; i++) {
        acc = 0.992 * acc + (Math.random() * 2 - 1) * 0.07;
        data[i] = acc;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 145;

      const rGain = ctx.createGain();
      rGain.gain.value = this.levels.rumble * 0.45;
      src.connect(low);
      low.connect(rGain);
      rGain.connect(master);
      src.start();
      this.rumbleGain = rGain;
    }

    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.master?.gain.setTargetAtTime(0.86, this.ctx.currentTime, 0.4);
    this.running = true;

    this.scheduleWhale();
    this.schedulePing();
  }

  public stop(): void {
    this.running = false;
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  /** 主动触发一次清越声呐 Ping 探针回响 */
  public playSonarPing(): void {
    if (!this.running || !this.ctx || !this.master || !this.delayNode || this.levels.ping < 0.03) {
      return;
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1320, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.levels.ping * 0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.master);
    gain.connect(this.delayNode);
    osc.start(now);
    osc.stop(now + 0.9);
  }

  /** 纯算法座头鲸长吟滑频合成 */
  private scheduleWhale(): void {
    if (!this.running) return;
    const id = window.setTimeout(() => {
      if (this.running && this.levels.whale > 0.04 && this.ctx && this.master && this.delayNode) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        const startF = 118 + Math.random() * 75;
        const peakF = startF * (1.45 + Math.random() * 0.55);
        const endF = startF * 0.72;
        const dur = 3.2 + Math.random() * 2.2;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startF, now);
        osc.frequency.exponentialRampToValueAtTime(peakF, now + dur * 0.42);
        osc.frequency.exponentialRampToValueAtTime(endF, now + dur);

        filter.type = 'lowpass';
        filter.frequency.value = 520;

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(this.levels.whale * 0.22, now + dur * 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        gain.connect(this.delayNode);

        osc.start(now);
        osc.stop(now + dur + 0.1);
      }
      this.scheduleWhale();
    }, 3400 + Math.random() * 4400);
    this.timers.push(id);
  }

  private schedulePing(): void {
    if (!this.running) return;
    const id = window.setTimeout(() => {
      this.playSonarPing();
      this.schedulePing();
    }, 4500 + Math.random() * 3200);
    this.timers.push(id);
  }
}
