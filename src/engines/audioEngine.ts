/**
 * 纯算法 Web Audio API 自然声景合成引擎
 * 零外部音频文件，纯数学实时生成：松风、檐雨、山涧清泉与五声远琴泛音
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, ThemeRealm } from '../core/theme';
import { WeatherType } from './landscapeEngine';

export interface SoundLevels {
  wind: number; // 0 ~ 1
  rain: number; // 0 ~ 1
  stream: number; // 0 ~ 1
  guqin: number; // 0 ~ 1
}

// 中国传统五声音阶（羽调与宫调频段，单位 Hz）
const DAY_PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const NIGHT_PENTATONIC = [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0];

export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private streamGain: GainNode | null = null;
  private guqinGain: GainNode | null = null;

  private running = false;
  private realm: ThemeRealm = 'qinglv';
  private levels: SoundLevels = {
    wind: 0.45,
    rain: 0.12,
    stream: 0.38,
    guqin: 0.34,
  };

  private guqinTimer: number | null = null;
  private dropletTimer: number | null = null;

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

  public getLevels(): SoundLevels {
    return { ...this.levels };
  }

  public setRealm(realm: ThemeRealm): void {
    this.realm = realm;
  }

  /** 启动或暂停自然声景 */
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
      this.buildGraph();
    }
    if (!this.ctx || !this.masterGain) return;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.85, now, 0.35);
    this.running = true;

    this.scheduleGuqin();
    this.scheduleRainDroplets();
  }

  public stop(): void {
    this.running = false;
    if (this.guqinTimer !== null) {
      window.clearTimeout(this.guqinTimer);
      this.guqinTimer = null;
    }
    if (this.dropletTimer !== null) {
      window.clearTimeout(this.dropletTimer);
      this.dropletTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.22);
    }
  }

  public setLevel(channel: keyof SoundLevels, value: number): void {
    const clamped = clamp(value, 0, 1);
    this.levels[channel] = clamped;
    this.applyLevels();
  }

  public setAllLevels(next: SoundLevels): void {
    this.levels = {
      wind: clamp(next.wind, 0, 1),
      rain: clamp(next.rain, 0, 1),
      stream: clamp(next.stream, 0, 1),
      guqin: clamp(next.guqin, 0, 1),
    };
    this.applyLevels();
  }

  /** 根据首屏天气与境域自动推演最契合的声景配比 */
  public deriveLevelsForAtmosphere(weather: WeatherType, realm: ThemeRealm): SoundLevels {
    const nightBonus = realm === 'yemo' ? 0.1 : 0;
    if (weather === 'rain') {
      return {
        wind: 0.42,
        rain: 0.78,
        stream: 0.52,
        guqin: 0.24 + nightBonus,
      };
    }
    if (weather === 'mist') {
      return {
        wind: 0.54,
        rain: 0.08,
        stream: 0.46,
        guqin: 0.42 + nightBonus,
      };
    }
    if (weather === 'snow') {
      return {
        wind: 0.64,
        rain: 0.0,
        stream: 0.16,
        guqin: 0.48 + nightBonus,
      };
    }
    return {
      wind: 0.4,
      rain: 0.04,
      stream: 0.42,
      guqin: 0.34 + nightBonus,
    };
  }

  /** 获取实时音频时域波形，用于水墨示波器 */
  public readWaveform(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.running) {
      target.fill(128);
      return false;
    }
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  private buildGraph(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.85;

    master.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = master;
    this.analyser = analyser;

    // 1. 粉红噪声缓冲（松风与溪流基底）
    const pinkBuffer = this.createNoiseBuffer(ctx, 4, 'pink');
    const whiteBuffer = this.createNoiseBuffer(ctx, 3, 'white');

    // === 松风通道 ===
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuffer;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 2.4;

    // 超低频摆动模拟阵阵松涛
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.11;
    const windLfoDepth = ctx.createGain();
    windLfoDepth.gain.value = 220;
    windLfo.connect(windLfoDepth);
    windLfoDepth.connect(windFilter.frequency);
    windLfo.start();

    const windGain = ctx.createGain();
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windGain = windGain;

    // === 檐雨通道 ===
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = whiteBuffer;
    rainSrc.loop = true;

    const rainHigh = ctx.createBiquadFilter();
    rainHigh.type = 'highpass';
    rainHigh.frequency.value = 1150;

    const rainLow = ctx.createBiquadFilter();
    rainLow.type = 'lowpass';
    rainLow.frequency.value = 4800;

    const rainGain = ctx.createGain();
    rainSrc.connect(rainHigh);
    rainHigh.connect(rainLow);
    rainLow.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;

    // === 山涧清泉通道 ===
    const streamSrc = ctx.createBufferSource();
    streamSrc.buffer = pinkBuffer;
    streamSrc.loop = true;

    const streamFilterA = ctx.createBiquadFilter();
    streamFilterA.type = 'bandpass';
    streamFilterA.frequency.value = 760;
    streamFilterA.Q.value = 3.2;

    const streamFilterB = ctx.createBiquadFilter();
    streamFilterB.type = 'bandpass';
    streamFilterB.frequency.value = 1620;
    streamFilterB.Q.value = 4.6;

    const streamLfo = ctx.createOscillator();
    streamLfo.frequency.value = 0.37;
    const streamLfoGain = ctx.createGain();
    streamLfoGain.gain.value = 360;
    streamLfo.connect(streamLfoGain);
    streamLfoGain.connect(streamFilterB.frequency);
    streamLfo.start();

    const streamGain = ctx.createGain();
    streamSrc.connect(streamFilterA);
    streamSrc.connect(streamFilterB);
    streamFilterA.connect(streamGain);
    streamFilterB.connect(streamGain);
    streamGain.connect(master);
    streamSrc.start();
    this.streamGain = streamGain;

    // === 远山古琴总控通道 ===
    const guqinGain = ctx.createGain();
    guqinGain.connect(master);
    this.guqinGain = guqinGain;

    this.applyLevels();
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number, type: 'pink' | 'white'): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    // Paul Kellet 经典粉红噪声滤波近似算法
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.065;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private applyLevels(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.windGain?.gain.setTargetAtTime(this.levels.wind * 0.52, now, 0.25);
    this.rainGain?.gain.setTargetAtTime(this.levels.rain * 0.18, now, 0.25);
    this.streamGain?.gain.setTargetAtTime(this.levels.stream * 0.42, now, 0.25);
    this.guqinGain?.gain.setTargetAtTime(this.levels.guqin * 0.45, now, 0.25);
  }

  /** 按留白韵律稀疏拨响五声古琴泛音 */
  private scheduleGuqin(): void {
    if (!this.running) return;
    const delay = 2100 + Math.random() * 3400;
    this.guqinTimer = window.setTimeout(() => {
      if (this.running && this.levels.guqin > 0.04) {
        this.pluckGuqinNote();
      }
      this.scheduleGuqin();
    }, delay);
  }

  private pluckGuqinNote(): void {
    if (!this.ctx || !this.guqinGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const scale = this.realm === 'yemo' ? NIGHT_PENTATONIC : DAY_PENTATONIC;
    const freq = scale[Math.floor(Math.random() * scale.length)];

    // 基音 + 清越二次泛音 + 极轻三次泛音
    const partials = [
      { mult: 1, amp: 0.45, decay: 3.4 },
      { mult: 2, amp: 0.18, decay: 2.1 },
      { mult: 3, amp: 0.07, decay: 1.2 },
    ];

    for (const part of partials) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = part.mult === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * part.mult, now);
      // 模拟古琴吟猱微幅滑音
      osc.frequency.exponentialRampToValueAtTime(freq * part.mult * 0.996, now + 0.18);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(part.amp, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + part.decay);

      osc.connect(env);
      env.connect(this.guqinGain);
      osc.start(now);
      osc.stop(now + part.decay + 0.05);
    }
  }

  /** 随机合成檐下水滴落波声，赋予雨声与清泉真实层次感 */
  private scheduleRainDroplets(): void {
    if (!this.running) return;
    const intensity = Math.max(this.levels.rain, this.levels.stream * 0.55);
    const delay = Math.max(140, 950 - intensity * 720) + Math.random() * 480;
    this.dropletTimer = window.setTimeout(() => {
      if (this.running && intensity > 0.14 && this.ctx && this.masterGain) {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const baseF = 850 + Math.random() * 1450;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseF, now);
        osc.frequency.exponentialRampToValueAtTime(baseF * 1.48, now + 0.065);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.022 * intensity, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

        osc.connect(env);
        env.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.1);
      }
      this.scheduleRainDroplets();
    }, delay);
  }
}
