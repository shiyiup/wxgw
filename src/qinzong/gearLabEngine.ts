/**
 * 齿轮传动比与扭矩交互实验室引擎
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp } from '../core/theme';
import { drawMechanicalGear, mixHexColor } from './tourbillonEngine';

export interface GearLabMetrics {
  ratio: number;
  outRpm: number;
  torqueFactor: number;
  modeText: string;
}

export class GearLabEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private z1 = 24;
  private z2 = 14;
  private inputRpm = 18;
  private blueprintMix = 0;
  private angle1 = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化齿轮传动实验室画布');
    this.ctx = ctx;

    let last = performance.now();
    let alive = true;
    let rafId = 0;
    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.angle1 += (this.inputRpm / 60) * Math.PI * 2 * dt;
      this.render();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  public setBlueprintMix(mix: number): void {
    this.blueprintMix = clamp(mix, 0, 1);
  }

  public setParams(z1: number, z2: number, rpm: number): GearLabMetrics {
    this.z1 = z1;
    this.z2 = z2;
    this.inputRpm = rpm;
    const ratio = z2 / z1;
    const outRpm = rpm / ratio;
    const modeText =
      Math.abs(ratio - 1) < 0.02 ? '反向等速' : ratio < 1 ? '反向增速' : '反向减速增扭';
    return {
      ratio,
      outRpm,
      torqueFactor: ratio,
      modeText,
    };
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const mix = this.blueprintMix;

    ctx.fillStyle = mixHexColor('#0f1118', '#0a2038', mix);
    ctx.fillRect(0, 0, w, h);

    // 根据两轮总齿数自适应模数，确保完美居中啮合
    const mod = Math.min(10.5, (w * 0.58) / (this.z1 + this.z2));
    const r1 = (this.z1 * mod) / 2;
    const r2 = (this.z2 * mod) / 2;
    const totalSpan = r1 + r2;
    const x1 = w * 0.5 - totalSpan * 0.5 + (r1 - r2) * 0.25;
    const x2 = x1 + r1 + r2;
    const cy = h * 0.52;

    // 精确反相啮合角（补偿半齿距确保绝不重叠穿模）
    const angle2 = -this.angle1 * (this.z1 / this.z2) + Math.PI / this.z2;

    drawMechanicalGear(ctx, x1, cy, r1, this.z1, this.angle1, {
      metalColor: 'rgba(215, 173, 104, 0.36)',
      rimColor: '#e4be78',
      blueprintMix: mix,
      spokes: 5,
      label: `主动轮 Z₁=${this.z1}`,
    });

    drawMechanicalGear(ctx, x2, cy, r2, this.z2, angle2, {
      metalColor: 'rgba(176, 192, 210, 0.36)',
      rimColor: '#c9d7e6',
      blueprintMix: mix,
      spokes: 4,
      label: `从动轮 Z₂=${this.z2}`,
    });

    // 啮合切点高亮微光
    const contactX = x1 + r1;
    const glow = ctx.createRadialGradient(contactX, cy, 2, contactX, cy, 28);
    glow.addColorStop(0, mixHexColor('#ebbe68', '#74c9ff', mix, 0.72));
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(contactX, cy, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mixHexColor('#e6d8be', '#c8e9ff', mix);
    ctx.font = '14px "Noto Serif SC", serif';
    ctx.fillText(`啮合中心距：${(r1 + r2).toFixed(1)} 单位 · 节圆相切精准传动`, 22, 34);
  }
}
