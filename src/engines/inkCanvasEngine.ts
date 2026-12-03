/**
 * 宣纸水墨晕染画案引擎
 * 模拟生宣毛细渗化（实时有机晕散队列）、行笔速度感知粗细、四种传统笔毫与宋画浅稿底图
 */

import { foleyAudio } from '../core/foleyAudio';
import { registerScopeCleanup } from '../core/lifecycle';
import { FractalNoise } from '../core/noise';
import { clamp, hexToRgb, lerp, RgbColor, rgbToCss } from '../core/theme';

export type BrushKind = 'jianhao' | 'yanghao' | 'kubi' | 'diantai';

interface BleedDrop {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: RgbColor;
  alpha: number;
  life: number;
  maxLife: number;
}

export class InkCanvasEngine {
  private inkCanvas: HTMLCanvasElement;
  private inkCtx: CanvasRenderingContext2D;
  private guideCanvas: HTMLCanvasElement;
  private guideCtx: CanvasRenderingContext2D;

  private brush: BrushKind = 'jianhao';
  private brushSize = 18;
  private wetness = 0.64;
  private density = 0.78;
  private colorRgb: RgbColor = hexToRgb('#222b32');
  private colorName = '徽州松烟';

  private isDrawing = false;
  private lastX = 0;
  private lastY = 0;
  private lastTime = 0;
  private currentWidth = 14;

  // 撤销历史（最多保留 16 步）
  private undoStack: ImageData[] = [];
  private bleedQueue: BleedDrop[] = [];
  private rafId: number | null = null;

  constructor(inkCanvas: HTMLCanvasElement, guideCanvas: HTMLCanvasElement) {
    this.inkCanvas = inkCanvas;
    this.guideCanvas = guideCanvas;
    const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true });
    const guideCtx = guideCanvas.getContext('2d');
    if (!inkCtx || !guideCtx) {
      throw new Error('无法初始化生宣水墨画案渲染上下文');
    }
    this.inkCtx = inkCtx;
    this.guideCtx = guideCtx;

    this.resize(false);
    this.bindEvents();
    this.startBleedLoop();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.inkCanvas;
  }

  public setBrush(kind: BrushKind): void {
    this.brush = kind;
  }

  public setSize(size: number): void {
    this.brushSize = clamp(size, 4, 60);
  }

  public setWetness(wetness: number): void {
    this.wetness = clamp(wetness, 0, 1);
  }

  public setDensity(density: number): void {
    this.density = clamp(density, 0.15, 1);
  }

  public setColor(hex: string, name: string): void {
    this.colorRgb = hexToRgb(hex);
    this.colorName = name;
  }

  public getColorName(): string {
    return this.colorName;
  }

  /** 切换宋画浅稿临摹底图可见性 */
  public setGuideVisible(visible: boolean): void {
    this.guideCanvas.classList.toggle('is-visible', visible);
  }

  /** 撤销上一笔 */
  public undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.bleedQueue = [];
    this.inkCtx.putImageData(prev, 0, 0);
    return true;
  }

  /** 换一张全新生宣 */
  public clear(): void {
    this.pushHistory();
    this.bleedQueue = [];
    this.inkCtx.clearRect(0, 0, this.inkCanvas.width, this.inkCanvas.height);
  }

  /** 判断画案是否已有笔墨内容 */
  public hasArtwork(): boolean {
    const data = this.inkCtx.getImageData(0, 0, this.inkCanvas.width, this.inkCanvas.height).data;
    for (let i = 3; i < data.length; i += 64) {
      if (data[i] > 10) return true;
    }
    return false;
  }

  private resize(preserveContent: boolean): void {
    const parent = this.inkCanvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(480, Math.floor(rect.width));
    const h = Math.max(360, Math.floor(rect.height));

    let snapshot: HTMLCanvasElement | null = null;
    if (preserveContent && this.inkCanvas.width > 0 && this.inkCanvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = this.inkCanvas.width;
      snapshot.height = this.inkCanvas.height;
      snapshot.getContext('2d')?.drawImage(this.inkCanvas, 0, 0);
    }

    this.inkCanvas.width = w;
    this.inkCanvas.height = h;
    this.guideCanvas.width = w;
    this.guideCanvas.height = h;

    if (snapshot) {
      this.inkCtx.drawImage(snapshot, 0, 0, w, h);
    }
    this.renderSongGuideDraft();
  }

  /** 绘制淡雅宋人山水构图浅稿，供观展者随性点染临摹 */
  private renderSongGuideDraft(): void {
    const ctx = this.guideCtx;
    const w = this.guideCanvas.width;
    const h = this.guideCanvas.height;
    const noise = new FractalNoise(2049);

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(54, 72, 68, 0.65)';
    ctx.setLineDash([4, 6]);

    // 远近三重宋画山峦草稿轮廓
    const layers = [
      { baseY: h * 0.56, amp: h * 0.24, freq: 0.0024, seed: 4.1, lw: 1.1 },
      { baseY: h * 0.68, amp: h * 0.28, freq: 0.0031, seed: 12.7, lw: 1.4 },
      { baseY: h * 0.82, amp: h * 0.16, freq: 0.0042, seed: 25.3, lw: 1.6 },
    ];

    for (const l of layers) {
      ctx.beginPath();
      ctx.lineWidth = l.lw;
      for (let x = 0; x <= w; x += 8) {
        const ridge = noise.ridgedFbm(x * l.freq, l.seed, 3);
        const y = l.baseY - ridge * l.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 江岸与孤舟浅稿示意
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(w * 0.58, h * 0.84);
    ctx.quadraticCurveTo(w * 0.62, h * 0.86, w * 0.67, h * 0.835);
    ctx.stroke();

    ctx.restore();
  }

  private pushHistory(): void {
    if (this.inkCanvas.width === 0 || this.inkCanvas.height === 0) return;
    const snap = this.inkCtx.getImageData(0, 0, this.inkCanvas.width, this.inkCanvas.height);
    this.undoStack.push(snap);
    if (this.undoStack.length > 16) {
      this.undoStack.shift();
    }
  }

  private bindEvents(): void {
    const onResize = () => this.resize(true);
    window.addEventListener('resize', onResize);
    registerScopeCleanup(() => {
      window.removeEventListener('resize', onResize);
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    });

    const getPos = (e: PointerEvent) => {
      const rect = this.inkCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.inkCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * this.inkCanvas.height,
      };
    };

    this.inkCanvas.addEventListener('pointerdown', (e) => {
      this.inkCanvas.setPointerCapture(e.pointerId);
      this.pushHistory();
      const pos = getPos(e);
      this.isDrawing = true;
      this.lastX = pos.x;
      this.lastY = pos.y;
      this.lastTime = performance.now();
      this.currentWidth = this.brushSize * 0.92;

      // 落笔顿锋，产生蓄墨起笔点并伴随微润纸毫轻擦声
      foleyAudio.playBrushStroke();
      this.stampDab(pos.x, pos.y, this.currentWidth * 1.05, 0.2);
    });

    this.inkCanvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing) return;
      const pos = getPos(e);
      const now = performance.now();
      const dt = Math.max(1, now - this.lastTime);
      const dist = Math.hypot(pos.x - this.lastX, pos.y - this.lastY);
      const velocity = dist / dt; // px/ms

      // 速度越快笔锋越细，模拟毛笔提按节奏
      const targetWidth = clamp(
        this.brushSize * (1.12 - Math.min(0.68, velocity * 0.42)),
        this.brushSize * 0.28,
        this.brushSize * 1.25
      );
      this.currentWidth = lerp(this.currentWidth, targetWidth, 0.34);

      const stepSize = Math.max(1.8, this.currentWidth * 0.22);
      const steps = Math.max(1, Math.ceil(dist / stepSize));

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ix = lerp(this.lastX, pos.x, t);
        const iy = lerp(this.lastY, pos.y, t);
        this.stampDab(ix, iy, this.currentWidth, velocity);
      }

      this.lastX = pos.x;
      this.lastY = pos.y;
      this.lastTime = now;
    });

    const endStroke = () => {
      this.isDrawing = false;
    };
    this.inkCanvas.addEventListener('pointerup', endStroke);
    this.inkCanvas.addEventListener('pointercancel', endStroke);
  }

  /** 根据笔毫类型与含水度渲染单次笔触印迹，并向晕染队列投放毛细扩散核 */
  private stampDab(x: number, y: number, width: number, velocity: number): void {
    const ctx = this.inkCtx;
    const baseAlpha = this.density * (this.brush === 'yanghao' ? 0.22 : 0.34);

    ctx.save();

    if (this.brush === 'kubi') {
      // 枯笔皴擦：多根散毫丝，快速行笔自然显露宣纸飞白
      const bristles = Math.max(5, Math.floor(width * 0.55));
      for (let i = 0; i < bristles; i++) {
        if (Math.random() < clamp(velocity * 0.28, 0.15, 0.65)) continue;
        const offsetAngle = Math.random() * Math.PI * 2;
        const offsetR = Math.random() * width * 0.52;
        const bx = x + Math.cos(offsetAngle) * offsetR;
        const by = y + Math.sin(offsetAngle) * offsetR;
        const r = Math.max(0.9, (width * 0.14) * (0.5 + Math.random()));
        ctx.fillStyle = rgbToCss(this.colorRgb, baseAlpha * (0.45 + Math.random() * 0.7));
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.brush === 'diantai') {
      // 点苔碎笔：错落墨点集群
      const cluster = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < cluster; i++) {
        const dx = (Math.random() - 0.5) * width * 1.3;
        const dy = (Math.random() - 0.5) * width * 0.9;
        const rx = width * (0.18 + Math.random() * 0.26);
        const ry = rx * (0.55 + Math.random() * 0.45);
        ctx.fillStyle = rgbToCss(this.colorRgb, baseAlpha * 1.15);
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 兼毫勾勒 / 羊毫晕染：柔化水墨核 + 边缘毛细羽化
      const radius = width * (this.brush === 'yanghao' ? 0.78 : 0.54);
      const grad = ctx.createRadialGradient(x, y, radius * 0.12, x, y, radius);
      const centerAlpha = clamp(baseAlpha * (this.brush === 'yanghao' ? 0.78 : 1.15), 0.05, 0.85);
      grad.addColorStop(0, rgbToCss(this.colorRgb, centerAlpha));
      grad.addColorStop(0.68, rgbToCss(this.colorRgb, centerAlpha * 0.62));
      grad.addColorStop(1, rgbToCss(this.colorRgb, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 当含水量充足时，异步激发宣纸纤维毛细晕染扩散
    if (this.wetness > 0.18 && this.brush !== 'kubi' && Math.random() < this.wetness * 0.48) {
      const extraSpread = width * (0.45 + this.wetness * (this.brush === 'yanghao' ? 1.55 : 0.85));
      this.bleedQueue.push({
        x: x + (Math.random() - 0.5) * width * 0.35,
        y: y + (Math.random() - 0.5) * width * 0.35,
        radius: width * 0.35,
        maxRadius: width * 0.35 + extraSpread,
        color: this.colorRgb,
        alpha: this.density * this.wetness * 0.065,
        life: 0,
        maxLife: 0.55 + this.wetness * 0.85,
      });
      if (this.bleedQueue.length > 180) {
        this.bleedQueue.shift();
      }
    }
  }

  /** 生宣毛细扩散渐进渲染循环 */
  private startBleedLoop(): void {
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      if (this.bleedQueue.length > 0) {
        const ctx = this.inkCtx;
        ctx.save();
        for (let i = this.bleedQueue.length - 1; i >= 0; i--) {
          const drop = this.bleedQueue[i];
          drop.life += dt;
          const progress = clamp(drop.life / drop.maxLife, 0, 1);
          const curR = lerp(drop.radius, drop.maxRadius, Math.sqrt(progress));
          const fade = (1 - progress) * drop.alpha;

          // 在外圈微弱抖动绘制，模拟宣纸纤维不规则渗化边缘
          const jitterX = drop.x + (Math.random() - 0.5) * 2.2;
          const jitterY = drop.y + (Math.random() - 0.5) * 2.2;
          const grad = ctx.createRadialGradient(jitterX, jitterY, curR * 0.35, jitterX, jitterY, curR);
          grad.addColorStop(0, rgbToCss(drop.color, fade * 0.38));
          grad.addColorStop(0.75, rgbToCss(drop.color, fade));
          grad.addColorStop(1, rgbToCss(drop.color, 0));

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(jitterX, jitterY, curR, 0, Math.PI * 2);
          ctx.fill();

          if (progress >= 1) {
            this.bleedQueue.splice(i, 1);
          }
        }
        ctx.restore();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
