/**
 * 月相万年历联动天文盘引擎
 * 按精确朔望月周期（29.530588 天）计算实时月龄、亮面比例并绘制高定星空月相盘
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp } from '../core/theme';
import { mixHexColor } from './tourbillonEngine';

export interface MoonCalendarInfo {
  dateText: string;
  phaseDesc: string;
}

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export class MoonCalendarEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private dayOffset = 0;
  private autoAdvance = false;
  private blueprintMix = 0;
  private onUpdate?: (info: MoonCalendarInfo) => void;

  constructor(canvas: HTMLCanvasElement, onUpdate?: (info: MoonCalendarInfo) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化月相万年历画布');
    this.ctx = ctx;
    this.onUpdate = onUpdate;

    let last = performance.now();
    let alive = true;
    let rafId = 0;
    const loop = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (this.autoAdvance) {
        this.dayOffset += dt * 4.5;
        if (this.dayOffset > 180) this.dayOffset = -180;
        this.emitInfo();
      }
      this.render();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
    this.emitInfo();
  }

  public setBlueprintMix(mix: number): void {
    this.blueprintMix = clamp(mix, 0, 1);
  }

  public setDayOffset(days: number): void {
    this.dayOffset = days;
    this.emitInfo();
  }

  public setAutoAdvance(enabled: boolean): void {
    this.autoAdvance = enabled;
  }

  public isAutoAdvance(): boolean {
    return this.autoAdvance;
  }

  private getCurrentDate(): Date {
    const base = new Date();
    return new Date(base.getTime() + this.dayOffset * 86400000);
  }

  /** 以 2000-01-06 18:14 UTC 已知新月为基准推算精密月龄 */
  private getMoonAge(date: Date): number {
    const synodic = 29.53058867;
    const refNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
    const diffDays = (date.getTime() - refNewMoon) / 86400000;
    return ((diffDays % synodic) + synodic) % synodic;
  }

  private getPhaseName(age: number): string {
    if (age < 1.8 || age > 27.7) return '朔月（新月）';
    if (age < 6.4) return '蛾眉月';
    if (age < 8.4) return '上弦月';
    if (age < 13.8) return '盈凸月';
    if (age < 15.8) return '望月（满月）';
    if (age < 21.2) return '亏凸月';
    if (age < 23.2) return '下弦月';
    return '残月';
  }

  private emitInfo(): void {
    const d = this.getCurrentDate();
    const age = this.getMoonAge(d);
    const illum = Math.round(((1 - Math.cos((age / 29.53058867) * Math.PI * 2)) / 2) * 100);
    const info: MoonCalendarInfo = {
      dateText: `${d.getFullYear()}年 ${d.getMonth() + 1}月 ${d.getDate()}日 · ${WEEKDAYS[d.getDay()]}`,
      phaseDesc: `${this.getPhaseName(age)} · 月龄 ${age.toFixed(1)} 日 · 亮面 ${illum}%`,
    };
    this.onUpdate?.(info);
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const mix = this.blueprintMix;
    const d = this.getCurrentDate();
    const age = this.getMoonAge(d);
    const phaseRatio = age / 29.53058867; // 0~1

    ctx.fillStyle = mixHexColor('#0c0e14', '#091f36', mix);
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const R = Math.min(w, h) * 0.43;

    // 外圈万年历银金表盘
    ctx.strokeStyle = mixHexColor('#d9b26a', '#74c9ff', mix);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // 1. 上半部夜空月相转盘视窗
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy - R * 0.06, R * 0.62, Math.PI * 1.06, Math.PI * 1.94);
    ctx.quadraticCurveTo(cx + R * 0.25, cy - R * 0.14, cx, cy - R * 0.02);
    ctx.quadraticCurveTo(cx - R * 0.25, cy - R * 0.14, cx - R * 0.61, cy - R * 0.18);
    ctx.closePath();
    ctx.fillStyle = mixHexColor('#0c1830', '#0b2d52', mix);
    ctx.fill();
    ctx.clip();

    // 旋转镀金星空与双金月盘
    ctx.save();
    ctx.translate(cx, cy + R * 0.08);
    ctx.rotate((phaseRatio - 0.5) * Math.PI);

    // 金星点缀
    ctx.fillStyle = mixHexColor('#f2d28b', '#a2dcff', mix);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const sr = R * (0.26 + ((i * 17) % 32) / 100);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * sr, Math.sin(a) * sr, i % 3 === 0 ? 2.2 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 满月金轮
    const moonR = R * 0.17;
    const drawGoldMoon = (mx: number, my: number) => {
      const mg = ctx.createRadialGradient(mx - 6, my - 6, 3, mx, my, moonR);
      mg.addColorStop(0, '#fff4cf');
      mg.addColorStop(0.65, mixHexColor('#e0b159', '#74c9ff', mix));
      mg.addColorStop(1, mixHexColor('#966b28', '#2c76b3', mix));
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, moonR, 0, Math.PI * 2);
      ctx.fill();
    };
    drawGoldMoon(0, -R * 0.44);
    drawGoldMoon(0, R * 0.44);
    ctx.restore();
    ctx.restore();

    // 月相视窗金边
    ctx.strokeStyle = mixHexColor('#d9b26a', '#74c9ff', mix);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - R * 0.06, R * 0.62, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();

    // 2. 下半部万年历三小盘
    const subY = cy + R * 0.34;
    const subR = R * 0.23;
    const drawSubDial = (sx: number, sy: number, label: string, val: string) => {
      ctx.strokeStyle = mixHexColor('#d7ad68', '#74c9ff', mix, 0.55);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, subR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = mixHexColor('#a99e8a', '#9cc2e6', mix);
      ctx.font = '12px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx, sy - 8);

      ctx.fillStyle = mixHexColor('#f4dfb4', '#e9f6ff', mix);
      ctx.font = '600 18px "Noto Serif SC", serif';
      ctx.fillText(val, sx, sy + 16);
    };

    drawSubDial(cx - R * 0.46, subY - 12, '月份', `${d.getMonth() + 1}月`);
    drawSubDial(cx, subY + 14, '日期', `${d.getDate()}日`);
    drawSubDial(cx + R * 0.46, subY - 12, '星期', WEEKDAYS[d.getDay()].slice(2));
  }
}
