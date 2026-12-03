/**
 * 纯算法 Web Audio 精密机械擒纵嘀嗒声与手动上链棘轮声引擎
 * 精准模拟瑞士杠杆擒纵三阶段声学微脉冲（解锁 + 传冲 + 落瓦）
 */

import { registerScopeCleanup } from '../core/lifecycle';

export class WatchAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = false;
  private isTick = true;

  constructor() {
    registerScopeCleanup(() => {
      this.enabled = false;
      if (this.ctx) {
        void this.ctx.close();
        this.ctx = null;
      }
    });
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public async toggle(): Promise<boolean> {
    if (!this.enabled) {
      await this.enable();
      return true;
    }
    this.enabled = false;
    return false;
  }

  public async enable(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.78;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.enabled = true;
  }

  /** 由机芯擒纵轮每一次真实步进回调触发，自动跟随振频与 0.1× 慢放倍率！ */
  public triggerEscapementTick(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const baseFreq = this.isTick ? 4200 : 3780;
    this.isTick = !this.isTick;

    // 瑞士杠杆擒纵 3 声微脉冲：解锁(0ms) -> 传冲(4ms) -> 落瓦(9ms)
    const offsets = [
      { dt: 0, f: baseFreq * 0.86, amp: 0.12 },
      { dt: 0.004, f: baseFreq * 1.18, amp: 0.24 },
      { dt: 0.009, f: baseFreq * 0.95, amp: 0.16 },
    ];

    for (const p of offsets) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(p.f, now + p.dt);

      filter.type = 'bandpass';
      filter.frequency.value = p.f;
      filter.Q.value = 6.5;

      gain.gain.setValueAtTime(0.0001, now + p.dt);
      gain.gain.linearRampToValueAtTime(p.amp, now + p.dt + 0.0008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dt + 0.011);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(now + p.dt);
      osc.stop(now + p.dt + 0.014);
    }
  }

  /** 手动上链时发出一串清脆机械棘轮上弦声 */
  public playWindingRatchet(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.028;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400 + i * 160, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.02);
    }
  }
}
