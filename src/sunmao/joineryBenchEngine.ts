/**
 * 经典榫卯交互试装台引擎
 * 支持 4 种经典传世榫卯（燕尾榫 / 粽角榫 / 楔钉榫 / 抱肩榫）鼠标拖拽咬合与自动演示
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, lerp, lerpColor, rgbToCss } from '../core/theme';

export type JoineryType = 'yanwei' | 'zongjiao' | 'xieding' | 'baojian';

export interface JoinerySpec {
  id: JoineryType;
  name: string;
  tag: string;
  desc: string;
}

export const JOINERY_SPECS: JoinerySpec[] = [
  {
    id: 'yanwei',
    name: '燕尾榫',
    tag: '抗拉锁定 · 盒匣与梁枋',
    desc: '阳榫呈外宽内窄之燕尾梯形，落入阴卯后受轴向拉力愈紧绝不脱出，乃古家具与大木转角最典范的抗拉结构。',
  },
  {
    id: 'zongjiao',
    name: '粽角榫',
    tag: '三面齐头 · 案几转角',
    desc: '三根方材于空间直角相交，外看六个面均严密齐平、不见榫端，因形似三角粽子而得名，尽显含蓄内敛之美。',
  },
  {
    id: 'xieding',
    name: '楔钉榫',
    tag: '斜楔锁死 · 弧形圈椅',
    desc: '两段弯材相接处互作高低半榫，中间打入一只微带锥度的硬木小楔钉，令上下左右四个方向彻底锁死。',
  },
  {
    id: 'baojian',
    name: '抱肩榫',
    tag: '斜肩承重 · 殿阁桌案',
    desc: '腿足顶端作 45° 斜肩与托腮榫舌，抱紧牙条与束腰，将上部案面荷载稳妥导入四足。',
  },
];

export class JoineryBenchEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private kind: JoineryType = 'yanwei';
  private themeMix = 0;

  // 阳榫相对咬合目标位置的偏移（0, 0 表示严丝合缝）
  private offsetX = 195;
  private offsetY = 0;
  private locked = false;
  private autoFitting = false;
  private dragging = false;
  private dragStartX = 0;
  private dragStartOffset = 0;

  private onStatusChange?: (locked: boolean, progress: number) => void;

  constructor(canvas: HTMLCanvasElement, onStatusChange?: (locked: boolean, progress: number) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化榫卯试装台画布');
    this.ctx = ctx;
    this.onStatusChange = onStatusChange;

    this.bindEvents();
    this.startLoop();
  }

  public setKind(kind: JoineryType): void {
    this.kind = kind;
    this.reset();
  }

  public setThemeMix(mix: number): void {
    this.themeMix = clamp(mix, 0, 1);
  }

  public reset(): void {
    this.offsetX = 195;
    this.offsetY = 0;
    this.locked = false;
    this.autoFitting = false;
    this.onStatusChange?.(false, 0);
  }

  public triggerAutoFit(): void {
    this.autoFitting = true;
    this.locked = false;
  }

  private bindEvents(): void {
    const toCanvasX = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.autoFitting = false;
      this.dragging = true;
      this.dragStartX = toCanvasX(e);
      this.dragStartOffset = this.offsetX;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const curX = toCanvasX(e);
      const next = clamp(this.dragStartOffset + (curX - this.dragStartX), 0, 230);
      this.offsetX = next;

      const prog = 1 - this.offsetX / 210;
      if (this.offsetX < 14) {
        this.offsetX = 0;
        if (!this.locked) {
          this.locked = true;
          this.onStatusChange?.(true, 1);
        }
      } else {
        this.locked = false;
        this.onStatusChange?.(false, clamp(prog, 0, 0.98));
      }
    });

    const release = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  private startLoop(): void {
    let alive = true;
    let rafId = 0;
    const tick = () => {
      if (!alive) return;
      if (this.autoFitting) {
        this.offsetX = lerp(this.offsetX, 0, 0.11);
        if (this.offsetX < 1.2) {
          this.offsetX = 0;
          this.autoFitting = false;
          if (!this.locked) {
            this.locked = true;
            this.onStatusChange?.(true, 1);
          }
        }
      }
      this.render();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const m = this.themeMix;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = rgbToCss(lerpColor({ r: 27, g: 19, b: 15 }, { r: 247, g: 242, b: 229 }, m));
    ctx.fillRect(0, 0, w, h);

    // 工作台木纹刻度线
    ctx.strokeStyle = rgbToCss(lerpColor({ r: 217, g: 155, b: 82 }, { r: 40, g: 52, b: 52 }, m), 0.08);
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 40; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cx = w * 0.44;
    const cy = h * 0.52;
    const woodA = rgbToCss(lerpColor({ r: 156, g: 89, b: 51 }, { r: 239, g: 231, b: 210 }, m));
    const woodB = rgbToCss(lerpColor({ r: 202, g: 132, b: 73 }, { r: 227, g: 216, b: 190 }, m));
    const strokeC = rgbToCss(lerpColor({ r: 244, g: 207, b: 150 }, { r: 30, g: 39, b: 39 }, m));

    // 导引对位虚线
    if (!this.locked) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = rgbToCss(lerpColor({ r: 225, g: 168, b: 92 }, { r: 167, g: 48, b: 36 }, m), 0.52);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 120, cy);
      ctx.lineTo(cx + 290, cy);
      ctx.stroke();
      ctx.restore();
    }

    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';

    // 左侧固定「卯眼木件」（母件）
    ctx.fillStyle = woodA;
    ctx.strokeStyle = strokeC;
    this.drawMortisePart(ctx, cx, cy);

    // 右侧可拖动「阳榫木件」（子件）
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.fillStyle = woodB;
    ctx.strokeStyle = this.locked ? '#d9a44c' : strokeC;
    this.drawTenonPart(ctx, cx, cy);
    ctx.restore();

    // 楔钉榫在咬合后自动落入中央锁紧木楔
    if (this.kind === 'xieding') {
      const pinDrop = this.locked ? 0 : -65;
      ctx.save();
      ctx.translate(cx + 12, cy + pinDrop);
      ctx.fillStyle = rgbToCss(lerpColor({ r: 228, g: 179, b: 99 }, { r: 167, g: 48, b: 36 }, m));
      ctx.strokeStyle = strokeC;
      ctx.beginPath();
      ctx.moveTo(-9, -48);
      ctx.lineTo(9, -48);
      ctx.lineTo(6, 48);
      ctx.lineTo(-6, 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 状态提示角标
    ctx.fillStyle = rgbToCss(lerpColor({ r: 230, g: 207, b: 178 }, { r: 42, g: 52, b: 52 }, m));
    ctx.font = '500 15px "Noto Serif SC", serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      this.locked
        ? '✓ 严丝合缝 · 榫卯已完全咬合锁定'
        : '← 按住并向左拖动右侧阳榫木件，对准卯口推入咬合',
      26,
      36
    );
  }

  private drawMortisePart(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.beginPath();
    if (this.kind === 'yanwei') {
      ctx.moveTo(cx - 210, cy - 88);
      ctx.lineTo(cx + 18, cy - 88);
      ctx.lineTo(cx + 18, cy - 28);
      ctx.lineTo(cx - 56, cy - 48);
      ctx.lineTo(cx - 56, cy + 48);
      ctx.lineTo(cx + 18, cy + 28);
      ctx.lineTo(cx + 18, cy + 88);
      ctx.lineTo(cx - 210, cy + 88);
    } else if (this.kind === 'zongjiao') {
      ctx.moveTo(cx - 210, cy - 92);
      ctx.lineTo(cx + 20, cy - 92);
      ctx.lineTo(cx - 38, cy - 34);
      ctx.lineTo(cx + 20, cy - 34);
      ctx.lineTo(cx + 20, cy + 34);
      ctx.lineTo(cx - 38, cy + 34);
      ctx.lineTo(cx + 20, cy + 92);
      ctx.lineTo(cx - 210, cy + 92);
    } else if (this.kind === 'xieding') {
      ctx.moveTo(cx - 210, cy - 72);
      ctx.lineTo(cx + 68, cy - 72);
      ctx.lineTo(cx + 68, cy - 4);
      ctx.lineTo(cx - 42, cy - 4);
      ctx.lineTo(cx - 42, cy + 72);
      ctx.lineTo(cx - 210, cy + 72);
    } else {
      // 抱肩榫斜肩卯座
      ctx.moveTo(cx - 210, cy - 96);
      ctx.lineTo(cx + 26, cy - 96);
      ctx.lineTo(cx - 24, cy - 44);
      ctx.lineTo(cx - 24, cy + 44);
      ctx.lineTo(cx + 26, cy + 96);
      ctx.lineTo(cx - 210, cy + 96);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawTenonPart(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.beginPath();
    if (this.kind === 'yanwei') {
      ctx.moveTo(cx + 20, cy - 88);
      ctx.lineTo(cx + 225, cy - 88);
      ctx.lineTo(cx + 225, cy + 88);
      ctx.lineTo(cx + 20, cy + 88);
      ctx.lineTo(cx + 20, cy + 28);
      ctx.lineTo(cx - 54, cy + 46);
      ctx.lineTo(cx - 54, cy - 46);
      ctx.lineTo(cx + 20, cy - 28);
    } else if (this.kind === 'zongjiao') {
      ctx.moveTo(cx + 22, cy - 92);
      ctx.lineTo(cx + 225, cy - 92);
      ctx.lineTo(cx + 225, cy + 92);
      ctx.lineTo(cx + 22, cy + 92);
      ctx.lineTo(cx - 36, cy + 34);
      ctx.lineTo(cx + 22, cy + 34);
      ctx.lineTo(cx + 22, cy - 34);
      ctx.lineTo(cx - 36, cy - 34);
    } else if (this.kind === 'xieding') {
      ctx.moveTo(cx + 70, cy - 72);
      ctx.lineTo(cx + 235, cy - 72);
      ctx.lineTo(cx + 235, cy + 72);
      ctx.lineTo(cx - 40, cy + 72);
      ctx.lineTo(cx - 40, cy - 2);
      ctx.lineTo(cx + 70, cy - 2);
    } else {
      ctx.moveTo(cx + 28, cy - 96);
      ctx.lineTo(cx + 225, cy - 96);
      ctx.lineTo(cx + 225, cy + 96);
      ctx.lineTo(cx + 28, cy + 96);
      ctx.lineTo(cx - 22, cy + 44);
      ctx.lineTo(cx - 22, cy - 44);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
