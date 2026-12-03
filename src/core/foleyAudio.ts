/**
 * 全站动作级物理微音效合成引擎（Foley Audio）
 * 纯 Web Audio API 实时运算，为研石、落笔、榫卯咬合、深潜切层、表冠棘齿与铃印提供细腻克制的触感声效
 */

class FoleySoundSynthesizer {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();

  private ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseBuf) {
        const len = Math.floor(this.ctx.sampleRate * 0.4);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuf = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private throttle(key: string, minMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  /** 矿石研钵细研砂石摩擦沙沙声 */
  public playGrindGrain(): void {
    if (!this.throttle('grind', 120)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuf) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 900;
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.11);
  }

  /** 生宣画案落笔微润纸毫轻擦声 */
  public playBrushStroke(): void {
    if (!this.throttle('brush', 220)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuf) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 920;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  /** 天工榫卯严丝合缝咬合的沉实硬木咔嗒声 */
  public playWoodSnap(): void {
    if (!this.throttle('wood', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [340, 620];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.012);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, now + idx * 0.012 + 0.065);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.012);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.09, now + idx * 0.012 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.012 + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.012);
      osc.stop(now + idx * 0.012 + 0.095);
    });
  }

  /** 幽溟万米深潜切水层时的耐压舱水波低频共鸣声（越深越沉郁） */
  public playDepthChamber(layerIndex: number): void {
    if (!this.throttle('depth', 280)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq = Math.max(92, 220 - layerIndex * 28);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.15, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.24);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  /** 微芒擒纵拨动表冠滑块时的精密机械棘齿微咔嗒声 */
  public playCrownClick(): void {
    if (!this.throttle('crown', 55)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(3200 + Math.random() * 450, now);
    filter.type = 'bandpass';
    filter.frequency.value = 3600;
    filter.Q.value = 5.5;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  /** 点亮游馆朱印或四象合璧时的古琴五声泛音清鸣 */
  public playSealStamp(isAllComplete = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = isAllComplete ? [261.63, 329.63, 392.0, 523.25] : [329.63, 440.0];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.5);
    });
  }
}

export const foleyAudio = new FoleySoundSynthesizer();
