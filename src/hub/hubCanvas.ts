/**
 * 总馆全屏四象流光背景与四联展屏实时自适应微缩艺术预览引擎
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { FractalNoise } from '../core/noise';
import { lerpColor, RgbColor, rgbToCss } from '../core/theme';

export type PavilionId = 'idle' | 'qinglv' | 'sunmao' | 'youming' | 'qinzong';

const MOOD_COLORS: Record<PavilionId, { a: RgbColor; b: RgbColor }> = {
  idle: { a: { r: 28, g: 56, b: 68 }, b: { r: 174, g: 138, b: 78 } },
  qinglv: { a: { r: 28, g: 108, b: 96 }, b: { r: 188, g: 152, b: 84 } },
  sunmao: { a: { r: 168, g: 92, b: 44 }, b: { r: 220, g: 170, b: 98 } },
  youming: { a: { r: 14, g: 96, b: 142 }, b: { r: 46, g: 214, b: 220 } },
  qinzong: { a: { r: 154, g: 122, b: 62 }, b: { r: 96, g: 148, b: 196 } },
};

/** 全屏沉浸背景引擎：随鼠标悬停的展馆实时切换意境光晕与粒子轨迹 */
export class HubAmbientEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;
  private activeMood: PavilionId = 'idle';
  private curA: RgbColor = { ...MOOD_COLORS.idle.a };
  private curB: RgbColor = { ...MOOD_COLORS.idle.b };
  private pointer = { x: 0.5, y: 0.4 };
  private stars: Array<{ x: number; y: number; vx: number; vy: number; r: number; p: number }> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化总馆背景画布');
    this.ctx = ctx;

    this.resize();
    for (let i = 0; i < 64; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.00018,
        vy: -0.00006 - Math.random() * 0.00018,
        r: 0.8 + Math.random() * 1.8,
        p: Math.random() * Math.PI * 2,
      });
    }

    const onResize = () => this.resize();
    const onPointerMove = (e: PointerEvent) => {
      this.pointer.x = e.clientX / Math.max(1, window.innerWidth);
      this.pointer.y = e.clientY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove);
    registerScopeCleanup(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    });
  }

  public setMood(mood: PavilionId): void {
    this.activeMood = mood;
  }

  public start(): void {
    let rafId = 0;
    let alive = true;
    const loop = (now: number) => {
      if (!alive) return;
      this.render(now);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private render(now: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const target = MOOD_COLORS[this.activeMood];

    this.curA = lerpColor(this.curA, target.a, 0.045);
    this.curB = lerpColor(this.curB, target.b, 0.045);

    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, w, h);

    const gx = w * (0.28 + this.pointer.x * 0.44);
    const gy = h * (0.18 + this.pointer.y * 0.38);
    const gradA = ctx.createRadialGradient(gx, gy, 20, gx, gy, Math.max(w, h) * 0.62);
    gradA.addColorStop(0, rgbToCss(this.curA, 0.38));
    gradA.addColorStop(0.55, rgbToCss(this.curB, 0.14));
    gradA.addColorStop(1, 'rgba(7, 11, 16, 0)');
    ctx.fillStyle = gradA;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.48);
    ctx.rotate(now * 0.00008);
    ctx.strokeStyle = rgbToCss(this.curB, 0.08);
    ctx.lineWidth = 1;
    for (let r = 180; r <= 540; r += 120) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    for (const s of this.stars) {
      s.x = (s.x + s.vx + 1) % 1;
      s.y = (s.y + s.vy + 1) % 1;
      const alpha = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(now * 0.0018 + s.p));
      ctx.fillStyle = rgbToCss(this.curB, alpha);
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** 启动四联展屏的专属实时自适应动态封面（自动匹配容器真实宽高比，零拉伸变形） */
export function startCardPreviews(): void {
  const noise = new FractalNoise(808);
  const canvases = Array.from(
    document.querySelectorAll<HTMLCanvasElement>('.card-preview-canvas')
  );

  const syncCanvasSizes = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of canvases) {
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(200, Math.floor(rect.width * dpr));
      const targetH = Math.max(160, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }
  };

  syncCanvasSizes();
  window.addEventListener('resize', syncCanvasSizes);

  let rafId = 0;
  let alive = true;
  const renderLoop = (now: number) => {
    if (!alive) return;
    const t = now * 0.001;
    for (const canvas of canvases) {
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const w = canvas.width;
      const h = canvas.height;
      const kind = canvas.dataset.preview;

      if (kind === 'qinglv') {
        drawQinglvPreview(ctx, w, h, t, noise);
      } else if (kind === 'sunmao') {
        drawSunmaoPreview(ctx, w, h, t);
      } else if (kind === 'youming') {
        drawYoumingPreview(ctx, w, h, t);
      } else if (kind === 'qinzong') {
        drawQinzongPreview(ctx, w, h, t);
      }
    }
    rafId = requestAnimationFrame(renderLoop);
  };
  rafId = requestAnimationFrame(renderLoop);
  registerScopeCleanup(() => {
    alive = false;
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', syncCanvasSizes);
  });
}

/** 预览一：动态青绿山水长卷 */
function drawQinglvPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  noise: FractalNoise
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#cfd8c9');
  bg.addColorStop(0.65, '#eee5ce');
  bg.addColorStop(1, '#8fb0a4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const sunR = Math.min(w, h) * 0.08;
  ctx.fillStyle = 'rgba(235, 198, 128, 0.78)';
  ctx.beginPath();
  ctx.arc(w * 0.72, h * 0.28, sunR, 0, Math.PI * 2);
  ctx.fill();

  const layers = [
    { y: h * 0.62, amp: h * 0.34, spd: 8, c1: '#49827f', c2: '#b8be9f' },
    { y: h * 0.74, amp: h * 0.36, spd: 14, c1: '#1d5e64', c2: '#548e70' },
    { y: h * 0.85, amp: h * 0.28, spd: 22, c1: '#15444d', c2: '#9a683e' },
  ];

  for (let l = 0; l < layers.length; l++) {
    const cfg = layers[l];
    const g = ctx.createLinearGradient(0, cfg.y - cfg.amp, 0, h);
    g.addColorStop(0, cfg.c1);
    g.addColorStop(1, cfg.c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) {
      const ridge = noise.ridgedFbm((x + t * cfg.spd) * 0.0042, l * 9.3, 3);
      ctx.lineTo(x, cfg.y - ridge * cfg.amp);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
}

/** 预览二：旋转三维斗拱线框与暖阁烛影 */
function drawSunmaoPreview(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
  bg.addColorStop(0, '#3a2216');
  bg.addColorStop(1, '#120b08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const unit = Math.min(w, h) / 260;
  const cx = w * 0.5;
  const cy = h * 0.55;
  const yaw = t * 0.55;
  const pitch = 0.34;
  const explode = (Math.sin(t * 0.9) * 0.5 + 0.5) * 18 * unit;

  const boxes = [
    { y: 30 * unit + explode * 0.8, sx: 48 * unit, sy: 24 * unit, sz: 48 * unit, c: '#c78548' },
    { y: 2 * unit, sx: 146 * unit, sy: 18 * unit, sz: 36 * unit, c: '#d89b5a' },
    { y: -18 * unit - explode * 0.6, sx: 38 * unit, sy: 18 * unit, sz: 132 * unit, c: '#e3b374' },
    { y: -42 * unit - explode * 1.2, sx: 192 * unit, sy: 16 * unit, sz: 44 * unit, c: '#f0cb8c' },
  ];

  const project = (x: number, y: number, z: number) => {
    const rx = x * Math.cos(yaw) - z * Math.sin(yaw);
    const rz = x * Math.sin(yaw) + z * Math.cos(yaw);
    const ry = y * Math.cos(pitch) - rz * Math.sin(pitch);
    const rz2 = y * Math.sin(pitch) + rz * Math.cos(pitch);
    const fov = 420 * unit;
    const scale = fov / (fov + rz2);
    return { x: cx + rx * scale, y: cy + ry * scale };
  };

  for (const b of boxes) {
    const hx = b.sx / 2;
    const hy = b.sy / 2;
    const hz = b.sz / 2;
    const pts = [
      [-hx, b.y - hy, -hz],
      [hx, b.y - hy, -hz],
      [hx, b.y + hy, -hz],
      [-hx, b.y + hy, -hz],
      [-hx, b.y - hy, hz],
      [hx, b.y - hy, hz],
      [hx, b.y + hy, hz],
      [-hx, b.y + hy, hz],
    ].map(([x, y, z]) => project(x, y, z));

    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    ctx.strokeStyle = b.c;
    ctx.lineWidth = Math.max(1.4, 1.4 * unit);
    ctx.beginPath();
    for (const [i, j] of edges) {
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[j].x, pts[j].y);
    }
    ctx.stroke();
  }
}

/** 预览三：深海荧光水母与丁达尔光束 */
function drawYoumingPreview(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#093452');
  bg.addColorStop(0.55, '#051a2e');
  bg.addColorStop(1, '#020810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const unit = Math.min(w, h) / 280;

  for (let i = 0; i < 4; i++) {
    const rx = w * (0.18 + i * 0.22) + Math.sin(t * 0.5 + i) * 16 * unit;
    const ray = ctx.createLinearGradient(rx, 0, rx + 50 * unit, h);
    ray.addColorStop(0, 'rgba(116, 224, 245, 0.16)');
    ray.addColorStop(1, 'rgba(116, 224, 245, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(rx - 22 * unit, 0);
    ctx.lineTo(rx + 28 * unit, 0);
    ctx.lineTo(rx + 78 * unit, h);
    ctx.lineTo(rx + 4 * unit, h);
    ctx.closePath();
    ctx.fill();
  }

  const jx = w * 0.5 + Math.sin(t * 0.9) * w * 0.12;
  const jy = h * 0.42 + Math.cos(t * 1.4) * h * 0.06;
  const pulse = Math.sin(t * 3.1) * 5 * unit;

  const glow = ctx.createRadialGradient(jx, jy, 4 * unit, jx, jy, 78 * unit);
  glow.addColorStop(0, 'rgba(72, 245, 240, 0.65)');
  glow.addColorStop(0.55, 'rgba(42, 160, 232, 0.22)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(jx, jy, 78 * unit, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(118, 250, 246, 0.85)';
  ctx.fillStyle = 'rgba(62, 220, 236, 0.34)';
  ctx.lineWidth = Math.max(1.5, 1.6 * unit);
  ctx.beginPath();
  ctx.ellipse(jx, jy, 38 * unit + pulse, 25 * unit - pulse * 0.4, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(jx + i * 11 * unit, jy + 2 * unit);
    for (let s = 1; s <= 6; s++) {
      ctx.lineTo(
        jx + i * 11 * unit + Math.sin(t * 3.6 - s * 0.9 + i) * 9 * unit,
        jy + 2 * unit + s * 16 * unit
      );
    }
    ctx.strokeStyle = 'rgba(118, 250, 246, 0.5)';
    ctx.stroke();
  }
}

/** 预览四：精密镂空黄金齿轮与陀飞轮 */
function drawQinzongPreview(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
  bg.addColorStop(0, '#1e1b18');
  bg.addColorStop(1, '#09090b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const unit = Math.min(w, h) / 280;

  const drawGear = (cx: number, cy: number, r: number, teeth: number, angle: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, 1.6 * unit);

    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      const rIn = r - 6 * unit;
      const rOut = r + 5 * unit;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
      ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8344c';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 * unit, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawGear(w * 0.42, h * 0.56, 68 * unit, 24, t * 0.5, '#d7b068');
  drawGear(w * 0.66, h * 0.34, 44 * unit, 16, -t * 0.75 + 0.18, '#b8c4d0');
  drawGear(w * 0.72, h * 0.68, 28 * unit, 12, t * 1.0, '#e5c686');
}
