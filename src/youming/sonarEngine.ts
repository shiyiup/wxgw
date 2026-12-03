/**
 * 多波束声呐脉冲海底地形扫描仪引擎
 * 支持点击发射真实扩散声呐波、点亮海底隐秘地标（热液黑烟囱/鲸落/海山/断层）与高程剖面绘图
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { FractalNoise } from '../core/noise';
import { clamp } from '../core/theme';

interface SeabedLandmark {
  xRatio: number;
  yRatio: number;
  name: string;
  depthM: number;
  discovered: boolean;
  flash: number;
}

interface SonarWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
}

export class SonarScannerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private noise = new FractalNoise(11000);

  private waves: SonarWave[] = [];
  private landmarks: SeabedLandmark[] = [];
  private autoPing = true;
  private lastAutoPing = 0;
  private onPingSound?: () => void;
  private onLandmarkUpdate?: (found: number, total: number, lastName?: string) => void;

  constructor(
    canvas: HTMLCanvasElement,
    onPingSound?: () => void,
    onLandmarkUpdate?: (found: number, total: number, lastName?: string) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化声呐扫描仪画布');
    this.ctx = ctx;
    this.onPingSound = onPingSound;
    this.onLandmarkUpdate = onLandmarkUpdate;

    this.resetTerrain();
    this.bindEvents();
    this.startLoop();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public setAutoPing(enabled: boolean): void {
    this.autoPing = enabled;
  }

  public isAutoPing(): boolean {
    return this.autoPing;
  }

  public resetTerrain(): void {
    this.noise.reseed(Math.floor(Math.random() * 90000) + 100);
    this.waves = [];
    this.landmarks = [
      { xRatio: 0.19, yRatio: 0.36, name: '深海热液黑烟囱群', depthM: 3840, discovered: false, flash: 0 },
      { xRatio: 0.38, yRatio: 0.52, name: '远古座头鲸落遗迹', depthM: 5120, discovered: false, flash: 0 },
      { xRatio: 0.56, yRatio: 0.28, name: '孤峰海底火山锥', depthM: 2960, discovered: false, flash: 0 },
      { xRatio: 0.74, yRatio: 0.58, name: '海沟俯冲断层崖', depthM: 9420, discovered: false, flash: 0 },
      { xRatio: 0.86, yRatio: 0.42, name: '挑战者极渊最深点', depthM: 10928, discovered: false, flash: 0 },
    ];
    this.onLandmarkUpdate?.(0, this.landmarks.length);
  }

  public emitPing(x?: number, y?: number): void {
    const px = x ?? this.canvas.width * 0.5;
    const py = y ?? this.canvas.height * 0.42;
    this.waves.push({
      x: px,
      y: py,
      r: 8,
      maxR: Math.hypot(this.canvas.width, this.canvas.height) * 0.85,
    });
    this.onPingSound?.();
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      this.emitPing(x, y);
    });
  }

  private startLoop(): void {
    let last = performance.now();
    let alive = true;
    let rafId = 0;
    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (this.autoPing && now - this.lastAutoPing > 4200) {
        this.lastAutoPing = now;
        this.emitPing(this.canvas.width * (0.25 + Math.random() * 0.5), this.canvas.height * 0.36);
      }

      this.update(dt);
      this.render();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  private update(dt: number): void {
    const w = this.canvas.width;
    const mapH = this.canvas.height * 0.74;

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const wave = this.waves[i];
      const prevR = wave.r;
      wave.r += 290 * dt;

      // 检测声呐波前是否扫过隐藏海底地标
      for (const lm of this.landmarks) {
        const lx = lm.xRatio * w;
        const ly = lm.yRatio * mapH;
        const dist = Math.hypot(lx - wave.x, ly - wave.y);
        if (dist >= prevR && dist <= wave.r) {
          lm.flash = 1;
          if (!lm.discovered) {
            lm.discovered = true;
            const found = this.landmarks.filter((m) => m.discovered).length;
            this.onLandmarkUpdate?.(found, this.landmarks.length, lm.name);
          }
        }
      }

      if (wave.r >= wave.maxR) {
        this.waves.splice(i, 1);
      }
    }

    for (const lm of this.landmarks) {
      lm.flash = Math.max(0, lm.flash - dt * 0.55);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const mapH = h * 0.74;

    ctx.fillStyle = '#031318';
    ctx.fillRect(0, 0, w, h);

    // 1. 测绘海底等深点阵（被声呐波前扫过处短暂高亮）
    const stepX = 24;
    const stepY = 20;
    for (let y = 16; y < mapH - 10; y += stepY) {
      for (let x = 16; x < w - 10; x += stepX) {
        const elev = this.noise.ridgedFbm(x * 0.0045, y * 0.0055, 3);
        let boost = 0;
        for (const wave of this.waves) {
          const d = Math.abs(Math.hypot(x - wave.x, y - wave.y) - wave.r);
          if (d < 46) {
            boost = Math.max(boost, 1 - d / 46);
          }
        }
        const alpha = clamp(0.09 + elev * 0.22 + boost * 0.65, 0.08, 0.96);
        const r = 1.2 + elev * 1.9 + boost * 1.6;
        ctx.fillStyle = boost > 0.2 ? `rgba(72, 248, 178, ${alpha.toFixed(2)})` : `rgba(56, 198, 224, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 声呐脉冲扩散环
    for (const wave of this.waves) {
      const a = clamp(1 - wave.r / wave.maxR, 0, 1);
      ctx.strokeStyle = `rgba(68, 246, 176, ${(a * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 已探测的海底地标标注
    for (const lm of this.landmarks) {
      if (!lm.discovered) continue;
      const lx = lm.xRatio * w;
      const ly = lm.yRatio * mapH;
      const glowR = 12 + lm.flash * 22;

      ctx.strokeStyle = `rgba(88, 250, 188, ${(0.65 + lm.flash * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#7effca';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '500 13px "Noto Serif SC", serif';
      ctx.fillStyle = '#dffef0';
      ctx.fillText(`${lm.name} (${lm.depthM}m)`, lx + 12, ly - 8);
    }

    // 4. 下方实时海底海沟高程剖面图
    ctx.fillStyle = 'rgba(2, 10, 16, 0.92)';
    ctx.fillRect(0, mapH, w, h - mapH);
    ctx.strokeStyle = 'rgba(64, 224, 192, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, mapH);
    ctx.lineTo(w, mapH);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) {
      const elev = this.noise.ridgedFbm(x * 0.0045, 2.2, 4);
      const py = mapH + 22 + (1 - elev) * (h - mapH - 36);
      ctx.lineTo(x, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const profGrad = ctx.createLinearGradient(0, mapH, 0, h);
    profGrad.addColorStop(0, 'rgba(56, 232, 186, 0.34)');
    profGrad.addColorStop(1, 'rgba(6, 28, 36, 0.06)');
    ctx.fillStyle = profGrad;
    ctx.fill();

    ctx.strokeStyle = '#42f2b0';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#8ad8ce';
    ctx.font = '12px "Noto Serif SC", serif';
    ctx.fillText('海底地形多波束声呐实时高程剖面（点击上方海区发射主动脉冲）', 18, mapH + 20);
  }
}
