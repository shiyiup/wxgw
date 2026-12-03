/**
 * 双境域状态管理与整页全帧同步交叉淡化插值器
 * 采用与 CSS `cubic-bezier(0.4, 0, 0.2, 1)` 数学完全等价的求解器，
 * 配合 `html.theme-syncing` 确保全站 DOM 元素与所有 Canvas 渲染引擎帧级同步交叉淡化
 */

import { registerScopeCleanup } from './lifecycle';

export type ThemeRealm = 'qinglv' | 'yemo';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export type RGB = RgbColor;

type ThemeListener = (mix: number, target: ThemeRealm) => void;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerpColor(c1: RgbColor, c2: RgbColor, t: number): RgbColor {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(lerp(c1.r, c2.r, k)),
    g: Math.round(lerp(c1.g, c2.g, k)),
    b: Math.round(lerp(c1.b, c2.b, k)),
  };
}

export function rgbToCss(c: RgbColor, alpha = 1): string {
  if (alpha >= 0.999) {
    return `rgb(${c.r}, ${c.g}, ${c.b})`;
  }
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha.toFixed(3)})`;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(c: RgbColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`.toUpperCase();
}

/** 精确求解 CSS cubic-bezier(0.4, 0, 0.2, 1) 曲线，确保 Canvas 插值与 CSS 过渡 100% 同步 */
export function cubicBezierStandard(x: number): number {
  const clamped = clamp(x, 0, 1);
  if (clamped === 0 || clamped === 1) return clamped;

  const p1x = 0.4;
  const p2x = 0.2;
  const p1y = 0.0;
  const p2y = 1.0;

  const sampleX = (t: number) => ((1 - 3 * p2x + 3 * p1x) * t + (3 * p2x - 6 * p1x)) * t * t + 3 * p1x * t;
  const sampleDX = (t: number) => (3 * (1 - 3 * p2x + 3 * p1x) * t + 2 * (3 * p2x - 6 * p1x)) * t + 3 * p1x;
  const sampleY = (t: number) => ((1 - 3 * p2y + 3 * p1y) * t + (3 * p2y - 6 * p1y)) * t * t + 3 * p1y * t;

  let t = clamped;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(t) - clamped;
    const d = sampleDX(t);
    if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-5) break;
    t = clamp(t - err / d, 0, 1);
  }
  return clamp(sampleY(t), 0, 1);
}

/** 通用双境域帧级同步淡化器：供任意展馆复用，统一协调 DOM 与 Canvas 850ms 交叉淡化 */
export class DualRealmSynchronizer {
  private mix = 0;
  private startMix = 0;
  private targetMix = 0;
  private animStart = 0;
  private duration = 850;
  private rafId: number | null = null;
  private cleanupTimer: number | null = null;
  private onMix: (mix: number) => void;

  constructor(onMix: (mix: number) => void, duration = 850) {
    this.onMix = onMix;
    this.duration = duration;
    registerScopeCleanup(() => this.destroy());
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.cleanupTimer !== null) {
      window.clearTimeout(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    document.documentElement.classList.remove('theme-syncing');
  }

  public getMix(): number {
    return this.mix;
  }

  public transitionTo(themeAttr: string, target: 0 | 1): void {
    const root = document.documentElement;
    if (this.cleanupTimer !== null) {
      window.clearTimeout(this.cleanupTimer);
    }

    // 开启整页同步过渡类并强制刷新样式，确保同一渲染帧同时触发 CSS 与 Canvas 动画
    root.classList.add('theme-syncing');
    void root.offsetWidth;
    root.setAttribute('data-theme', themeAttr);

    this.startMix = this.mix;
    this.targetMix = target;
    this.animStart = performance.now();

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }

    const tick = (now: number) => {
      const progress = clamp((now - this.animStart) / this.duration, 0, 1);
      const eased = cubicBezierStandard(progress);
      this.mix = lerp(this.startMix, this.targetMix, eased);
      this.onMix(this.mix);

      if (progress < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.mix = this.targetMix;
        this.rafId = null;
        this.onMix(this.mix);
        this.cleanupTimer = window.setTimeout(() => {
          root.classList.remove('theme-syncing');
          this.cleanupTimer = null;
        }, 40);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }
}

/** 卷一《千峰青绿》主题控制器（基于 DualRealmSynchronizer 封装） */
export class ThemeController {
  private realm: ThemeRealm = 'qinglv';
  private listeners = new Set<ThemeListener>();
  private sync: DualRealmSynchronizer;

  constructor() {
    this.sync = new DualRealmSynchronizer(() => this.notify(), 850);
  }

  public getRealm(): ThemeRealm {
    return this.realm;
  }

  public getMix(): number {
    return this.sync.getMix();
  }

  public subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener);
    listener(this.sync.getMix(), this.realm);
    return () => this.listeners.delete(listener);
  }

  public setRealm(next: ThemeRealm): void {
    if (this.realm === next && this.sync.getMix() === (next === 'yemo' ? 1 : 0)) {
      return;
    }
    this.realm = next;
    this.sync.transitionTo(next, next === 'yemo' ? 1 : 0);
  }

  private notify(): void {
    const mix = this.sync.getMix();
    for (const fn of this.listeners) {
      fn(mix, this.realm);
    }
  }
}
