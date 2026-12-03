/**
 * 首屏深海丁达尔光束、海洋雪与跟随光标荧光水母引擎
 * 支持「实景潜航」与「声呐测绘」双境同步交叉淡化及点击光脉爆发
 */

import { observeElementVisibility } from '../core/experience';
import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, lerp, lerpColor, RgbColor, rgbToCss } from '../core/theme';
import { ShallowEcosystem } from './shallowEcosystem';

interface MarineSnow {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  glow: boolean;
}

interface BioPulse {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export class AbyssHeroEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;

  private sonarMix = 0; // 0 = 实景潜航, 1 = 声呐测绘
  private depthRatio = 0; // 0 ~ 1（来自页面滚动）

  private jelly = {
    x: 640,
    y: 320,
    vx: 0,
    vy: 0,
    angle: 0,
  };
  private target = { x: 640, y: 300, hasPointer: false };
  private snow: MarineSnow[] = [];
  private pulses: BioPulse[] = [];
  private shallowEco?: ShallowEcosystem;
  private isVisible = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化深海首屏画布');
    this.ctx = ctx;

    this.resize();
    this.shallowEco = new ShallowEcosystem(this.width, this.height);
    this.jelly.x = this.width * 0.62;
    this.jelly.y = this.height * 0.42;
    this.target.x = this.jelly.x;
    this.target.y = this.jelly.y;

    for (let i = 0; i < 110; i++) {
      this.snow.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.7 + Math.random() * 2.1,
        vy: 6 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        glow: i % 5 === 0,
      });
    }

    this.bindEvents();
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
    });
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public setSonarMix(mix: number): void {
    this.sonarMix = clamp(mix, 0, 1);
  }

  public setDepthRatio(ratio: number): void {
    this.depthRatio = clamp(ratio, 0, 1);
  }

  public triggerBioPulse(x?: number, y?: number): void {
    this.pulses.push({
      x: x ?? this.jelly.x,
      y: y ?? this.jelly.y,
      r: 18,
      maxR: 280,
      alpha: 0.85,
    });
  }

  public start(): void {
    let last = performance.now();
    let alive = true;
    let rafId = 0;
    const loop = (now: number) => {
      if (!alive) return;
      if (this.isVisible) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.update(dt, now * 0.001);
        this.render(now * 0.001);
      } else {
        last = now;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(320, rect.width);
    this.height = Math.max(480, rect.height);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.shallowEco?.resize(this.width, this.height);
  }

  private bindEvents(): void {
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);
    registerScopeCleanup(() => window.removeEventListener('resize', onResize));
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.target.x = e.clientX - rect.left;
      this.target.y = e.clientY - rect.top;
      this.target.hasPointer = true;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.triggerBioPulse(e.clientX - rect.left, e.clientY - rect.top);
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.target.hasPointer = false;
    });
  }

  private update(dt: number, t: number): void {
    const tx = this.target.hasPointer
      ? this.target.x
      : this.width * 0.62 + Math.sin(t * 0.55) * 110;
    const ty = this.target.hasPointer
      ? this.target.y
      : this.height * 0.42 + Math.cos(t * 0.82) * 55;

    const dx = tx - this.jelly.x;
    const dy = ty - this.jelly.y;
    this.jelly.vx = lerp(this.jelly.vx, dx * 1.4, dt * 2.4);
    this.jelly.vy = lerp(this.jelly.vy, dy * 1.4, dt * 2.4);
    this.jelly.x += this.jelly.vx * dt;
    this.jelly.y += this.jelly.vy * dt;

    const tilt = clamp(this.jelly.vx * 0.0024, -0.45, 0.45);
    this.jelly.angle = lerp(this.jelly.angle, tilt, dt * 4);

    for (const s of this.snow) {
      s.y -= s.vy * dt;
      s.x += Math.sin(t * 0.7 + s.phase) * 8 * dt;
      if (s.y < -10) {
        s.y = this.height + 10;
        s.x = Math.random() * this.width;
      }
    }

    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.r += 165 * dt;
      p.alpha = Math.max(0, (1 - p.r / p.maxR) * 0.82);
      if (p.r >= p.maxR) this.pulses.splice(i, 1);
    }

    this.shallowEco?.update(dt, t, this.target.x, this.target.y, this.target.hasPointer);
  }

  private render(t: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const sm = this.sonarMix;

    ctx.clearRect(0, 0, w, h);

    // 1. 声呐测绘经纬扫描网格（随 sonarMix 显现）
    if (sm > 0.03) {
      ctx.save();
      ctx.strokeStyle = `rgba(62, 242, 158, ${(0.14 * sm).toFixed(3)})`;
      ctx.lineWidth = 1;
      const g = 56;
      ctx.beginPath();
      for (let x = 0; x < w; x += g) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 0; y < h; y += g) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // 雷达扫描水平线
      const scanY = (t * 95) % h;
      const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY);
      scanGrad.addColorStop(0, 'rgba(62, 242, 158, 0)');
      scanGrad.addColorStop(1, `rgba(62, 242, 158, ${(0.24 * sm).toFixed(3)})`);
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 40, w, 40);
      ctx.restore();
    }

    // 2. 水下丁达尔光束（实景潜航主导，随下潜深度与声呐切换渐弱）
    const rayStrength = (1 - sm * 0.72) * clamp(1 - this.depthRatio * 1.4, 0.15, 1);
    if (rayStrength > 0.04) {
      for (let i = 0; i < 6; i++) {
        const baseX = w * (0.1 + i * 0.16) + Math.sin(t * 0.35 + i * 1.3) * 38;
        const spread = 52 + (i % 3) * 28;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + 120, h * 0.92);
        const rayCol = lerpColor({ r: 108, g: 222, b: 248 }, { r: 62, g: 242, b: 158 }, sm);
        rayGrad.addColorStop(0, rgbToCss(rayCol, 0.17 * rayStrength));
        rayGrad.addColorStop(0.6, rgbToCss(rayCol, 0.05 * rayStrength));
        rayGrad.addColorStop(1, rgbToCss(rayCol, 0));

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX - spread * 0.45, 0);
        ctx.lineTo(baseX + spread * 0.55, 0);
        ctx.lineTo(baseX + spread * 2.4, h);
        ctx.lineTo(baseX - spread * 0.6, h);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. 浅海透光带海洋生态群落（滑翔蝠鲼、银蓝鱼群、伴游小水母与折射气泡）
    this.shallowEco?.render(ctx, t, this.depthRatio, sm);

    // 4. 浮游海雪与深海荧光微生物颗粒
    for (const s of this.snow) {
      const flicker = 0.45 + 0.55 * Math.sin(t * 2.4 + s.phase);
      const c: RgbColor = s.glow
        ? lerpColor({ r: 74, g: 238, b: 248 }, { r: 62, g: 242, b: 158 }, sm)
        : { r: 196, g: 230, b: 245 };
      ctx.fillStyle = rgbToCss(c, (s.glow ? 0.65 : 0.25) * flicker);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. 生物荧光脉冲扩散环
    for (const p of this.pulses) {
      const col = lerpColor({ r: 72, g: 236, b: 248 }, { r: 62, g: 242, b: 158 }, sm);
      ctx.strokeStyle = rgbToCss(col, p.alpha);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. 跟随光标的拟态荧光水母（柔性多触手 + 生物脉冲伞盖）
    this.renderJellyfish(ctx, t, sm);
  }

  private renderJellyfish(ctx: CanvasRenderingContext2D, t: number, sm: number): void {
    const jx = this.jelly.x;
    const jy = this.jelly.y;
    const beat = Math.sin(t * 2.8);
    const rx = 56 + beat * 9;
    const ry = 38 - beat * 5;

    const mainCol = lerpColor({ r: 66, g: 234, b: 248 }, { r: 62, g: 242, b: 158 }, sm);
    const coreCol = lerpColor({ r: 162, g: 118, b: 255 }, { r: 146, g: 255, b: 204 }, sm);

    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(this.jelly.angle);

    // 外围幽蓝光晕
    const halo = ctx.createRadialGradient(0, -4, 8, 0, 12, 145);
    halo.addColorStop(0, rgbToCss(mainCol, 0.34));
    halo.addColorStop(0.5, rgbToCss(coreCol, 0.12));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 12, 145, 0, Math.PI * 2);
    ctx.fill();

    // 7 条柔性摆动触手
    for (let i = -3; i <= 3; i++) {
      const baseOffX = i * 13;
      const len = 135 - Math.abs(i) * 14;
      ctx.beginPath();
      ctx.moveTo(baseOffX, 4);
      for (let s = 1; s <= 10; s++) {
        const ratio = s / 10;
        const sway =
          Math.sin(t * 3.2 - ratio * 4.4 + i * 0.9) * (10 + ratio * 18) -
          this.jelly.vx * ratio * 0.08;
        ctx.lineTo(baseOffX + sway, 4 + ratio * len);
      }
      ctx.strokeStyle = rgbToCss(i % 2 === 0 ? mainCol : coreCol, 0.56 - Math.abs(i) * 0.06);
      ctx.lineWidth = i === 0 ? 2.4 : 1.5;
      ctx.stroke();
    }

    // 半透明发光伞盖
    const bellGrad = ctx.createRadialGradient(0, -14, 4, 0, 0, rx);
    bellGrad.addColorStop(0, rgbToCss(coreCol, lerp(0.74, 0.25, sm)));
    bellGrad.addColorStop(0.65, rgbToCss(mainCol, lerp(0.42, 0.14, sm)));
    bellGrad.addColorStop(1, rgbToCss(mainCol, 0.08));

    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = rgbToCss(mainCol, 0.92);
    ctx.lineWidth = sm > 0.5 ? 2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 4, rx, ry, 0, Math.PI, 0);
    ctx.quadraticCurveTo(rx * 0.5, 14 + beat * 3, 0, 7);
    ctx.quadraticCurveTo(-rx * 0.5, 14 + beat * 3, -rx, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 声呐测绘态显示生物尺寸定位十字与标框
    if (sm > 0.25) {
      ctx.strokeStyle = `rgba(62, 242, 158, ${(sm * 0.72).toFixed(2)})`;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-rx - 14, -ry - 10, (rx + 14) * 2, ry + 135);
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(196, 255, 224, ${(sm * 0.9).toFixed(2)})`;
      ctx.font = '12px "Noto Serif SC", monospace';
      ctx.fillText('目标：发光水母（声学散射强）', -rx - 12, -ry - 16);
    }

    ctx.restore();
  }
}
