/**
 * 首屏浅海透光带（0 ~ 200m）轻量化海洋生态群落模块
 * 包含：远景滑翔蝠鲼（魔鬼鱼）、中远景银蓝游弋鱼群（响应光标轻柔避让）、伴游小型透明水母与浅海折射气泡
 * 全程预分配固定数量实例、零贴图与零高耗模糊滤镜，随下潜深度自然渐隐并无缝兼容声呐测绘模式
 */

import { clamp, lerp, lerpColor, rgbToCss } from '../core/theme';

interface MantaRay {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  phase: number;
  dir: 1 | -1;
}

interface SchoolFish {
  schoolIdx: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
  size: number;
  phase: number;
  speedMul: number;
}

interface FishSchool {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

interface MiniJelly {
  x: number;
  y: number;
  scale: number;
  speed: number;
  phase: number;
}

interface ShallowBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
}

export class ShallowEcosystem {
  private width = 1280;
  private height = 720;
  private mantas: MantaRay[] = [];
  private schools: FishSchool[] = [];
  private fishes: SchoolFish[] = [];
  private miniJellies: MiniJelly[] = [];
  private bubbles: ShallowBubble[] = [];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.initEntities();
  }

  private initEntities(): void {
    const w = this.width;
    const h = this.height;

    // 1. 两只远景错落巡游的优雅蝠鲼（魔鬼鱼）
    this.mantas = [
      { x: w * 0.24, y: h * 0.26, vx: 26, vy: -3.5, scale: 0.92, phase: 0.4, dir: 1 },
      { x: w * 0.84, y: h * 0.52, vx: -20, vy: -2.2, scale: 0.64, phase: 2.6, dir: -1 },
    ];

    // 2. 两群银蓝浅海鱼群（共 22 条，错落分布于中上层与中右水域）
    this.schools = [
      { x: w * 0.36, y: h * 0.34, dir: 1, speed: 34, phase: 0.2 },
      { x: w * 0.74, y: h * 0.64, dir: -1, speed: 28, phase: 2.1 },
    ];

    this.fishes = [];
    const counts = [12, 10];
    counts.forEach((cnt, sIdx) => {
      const sc = this.schools[sIdx];
      for (let i = 0; i < cnt; i++) {
        const angle = (i / cnt) * Math.PI * 2 + sIdx;
        const radX = 18 + (i % 4) * 24;
        const radY = 10 + (i % 3) * 14;
        const ox = Math.cos(angle) * radX;
        const oy = Math.sin(angle) * radY;
        this.fishes.push({
          schoolIdx: sIdx,
          ox,
          oy,
          x: sc.x + ox,
          y: sc.y + oy,
          size: 7.5 + (i % 4) * 2.1,
          phase: i * 0.85 + sIdx * 1.7,
          speedMul: 0.9 + (i % 3) * 0.12,
        });
      }
    });

    // 3. 三只远近景深错落的伴游小型海月水母
    this.miniJellies = [
      { x: w * 0.2, y: h * 0.48, scale: 0.42, speed: 12, phase: 0.5 },
      { x: w * 0.79, y: h * 0.24, scale: 0.36, speed: 10, phase: 2.3 },
      { x: w * 0.88, y: h * 0.72, scale: 0.48, speed: 13, phase: 4.1 },
    ];

    // 4. 十六颗晶莹上升的浅海微光折射气泡
    this.bubbles = Array.from({ length: 16 }, (_, i) => ({
      x: ((i * 0.293 + 0.08) % 1) * w,
      y: ((i * 0.417 + 0.12) % 1) * h,
      r: 2 + (i % 4) * 1.3,
      vy: 24 + (i % 5) * 9,
      phase: i * 1.37,
    }));
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  public update(
    dt: number,
    t: number,
    pointerX: number,
    pointerY: number,
    hasPointer: boolean
  ): void {
    const w = this.width;
    const h = this.height;

    // 1. 蝠鲼缓慢滑翔循环
    for (const m of this.mantas) {
      m.x += m.vx * dt;
      m.y += (m.vy + Math.sin(t * 0.9 + m.phase) * 6) * dt;
      if (m.dir === 1 && m.x > w + 160) {
        m.x = -150;
        m.y = h * (0.2 + ((m.phase * 0.31) % 0.42));
      } else if (m.dir === -1 && m.x < -160) {
        m.x = w + 150;
        m.y = h * (0.24 + ((m.phase * 0.27) % 0.45));
      }
      if (m.y < h * 0.14) m.vy = Math.abs(m.vy);
      if (m.y > h * 0.72) m.vy = -Math.abs(m.vy);
    }

    // 2. 鱼群领航巡游与轻柔指针避让
    for (const sc of this.schools) {
      sc.x += sc.dir * sc.speed * dt;
      sc.y += Math.sin(t * 0.75 + sc.phase) * 9 * dt;
      if (sc.dir === 1 && sc.x > w + 140) {
        sc.x = -130;
        sc.y = h * (0.22 + ((sc.phase * 0.37) % 0.45));
      } else if (sc.dir === -1 && sc.x < -140) {
        sc.x = w + 130;
        sc.y = h * (0.25 + ((sc.phase * 0.29) % 0.48));
      }
    }

    for (const f of this.fishes) {
      const sc = this.schools[f.schoolIdx];
      let targetX = sc.x + f.ox + Math.sin(t * 1.4 + f.phase) * 8;
      let targetY = sc.y + f.oy + Math.cos(t * 1.8 + f.phase) * 6;

      // 光标靠近时小鱼柔和散开，随后自然回拢
      if (hasPointer) {
        const dx = f.x - pointerX;
        const dy = f.y - pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1 && distSq < 150 * 150) {
          const dist = Math.sqrt(distSq);
          const push = ((150 - dist) / 150) * 58;
          targetX += (dx / dist) * push;
          targetY += (dy / dist) * push;
        }
      }

      // 若领航刚跨屏回环，小鱼跟随无拖尾瞬移
      if (Math.abs(targetX - f.x) > w * 0.65) {
        f.x = targetX;
        f.y = targetY;
      } else {
        f.x = lerp(f.x, targetX, Math.min(1, dt * 3.2 * f.speedMul));
        f.y = lerp(f.y, targetY, Math.min(1, dt * 3.2 * f.speedMul));
      }
    }

    // 3. 伴游小水母缓慢搏动浮游
    for (const j of this.miniJellies) {
      j.y -= (j.speed + Math.sin(t * 2.4 + j.phase) * 5) * dt;
      j.x += Math.sin(t * 0.65 + j.phase) * 10 * dt;
      if (j.y < -70) {
        j.y = h + 65;
        j.x = w * (0.14 + ((j.x / Math.max(1, w) + 0.31) % 0.76));
      }
    }

    // 4. 浅海折射气泡摇曳上浮
    for (const b of this.bubbles) {
      b.y -= b.vy * dt;
      b.x += Math.sin(t * 2.1 + b.phase) * 12 * dt;
      if (b.y < -14) {
        b.y = h + 14;
        b.x = ((b.x + w * 0.27) % w + w) % w;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, t: number, depthRatio: number, sonarMix: number): void {
    // 随下潜深度渐隐：首屏浅海最丰盈，潜入午夜带后自然淡出让位给深渊幽暗
    const shallowVisibility = clamp(1 - depthRatio * 1.75, 0.14, 1);

    this.renderMantaRays(ctx, t, shallowVisibility, sonarMix);
    this.renderFishSchools(ctx, t, shallowVisibility, sonarMix);
    this.renderMiniJellies(ctx, t, clamp(1 - depthRatio * 0.9, 0.35, 1), sonarMix);
    this.renderBubbles(ctx, shallowVisibility, sonarMix);
  }

  private renderMantaRays(
    ctx: CanvasRenderingContext2D,
    t: number,
    vis: number,
    sm: number
  ): void {
    const bodyCol = lerpColor({ r: 16, g: 56, b: 86 }, { r: 30, g: 132, b: 96 }, sm);
    const rimCol = lerpColor({ r: 112, g: 222, b: 245 }, { r: 78, g: 248, b: 170 }, sm);

    for (const m of this.mantas) {
      const flap = Math.sin(t * 1.45 + m.phase);
      const wingSpan = 62 + flap * 9;
      const wingDrop = flap * 15;

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(m.dir * m.scale, m.scale);
      ctx.rotate(Math.sin(t * 0.7 + m.phase) * 0.06);
      ctx.globalAlpha = vis * lerp(0.56, 0.44, sm);

      // 细长柔韧鞭尾
      ctx.beginPath();
      ctx.moveTo(-36, 0);
      ctx.quadraticCurveTo(-70, Math.sin(t * 2.2 + m.phase) * 7, -108, Math.sin(t * 2.2 + m.phase - 1) * 11);
      ctx.strokeStyle = rgbToCss(rimCol, 0.58);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 优雅滑翔的双翼菱形身躯与吻前头鳍
      ctx.beginPath();
      ctx.moveTo(42, -5); // 右侧头鳍
      ctx.quadraticCurveTo(32, -16, 16, -24);
      ctx.bezierCurveTo(6, -wingSpan * 0.78, -14, -wingSpan, -24, -wingSpan * 0.74 + wingDrop * 0.45);
      ctx.quadraticCurveTo(-28, -22, -40, 0);
      ctx.quadraticCurveTo(-28, 22, -24, wingSpan * 0.74 - wingDrop * 0.45);
      ctx.bezierCurveTo(-14, wingSpan, 6, wingSpan * 0.78, 16, 24);
      ctx.quadraticCurveTo(32, 16, 42, 5); // 左侧头鳍
      ctx.quadraticCurveTo(34, 2, 34, 0);
      ctx.quadraticCurveTo(34, -2, 42, -5);
      ctx.closePath();

      const grad = ctx.createLinearGradient(40, 0, -45, 0);
      grad.addColorStop(0, rgbToCss(rimCol, lerp(0.32, 0.22, sm)));
      grad.addColorStop(0.55, rgbToCss(bodyCol, lerp(0.86, 0.25, sm)));
      grad.addColorStop(1, rgbToCss(bodyCol, lerp(0.55, 0.14, sm)));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = rgbToCss(rimCol, lerp(0.45, 0.78, sm));
      ctx.lineWidth = sm > 0.3 ? 1.4 : 1.1;
      ctx.stroke();

      // 迎向阳光丁达尔光束的淡雅背脊反光纹
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(-2, -3, -30, 0);
      ctx.strokeStyle = rgbToCss(rimCol, 0.42);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.restore();
    }
  }

  private renderFishSchools(
    ctx: CanvasRenderingContext2D,
    t: number,
    vis: number,
    sm: number
  ): void {
    const bodyCol = lerpColor({ r: 122, g: 224, b: 244 }, { r: 66, g: 245, b: 161 }, sm);
    const backCol = lerpColor({ r: 42, g: 128, b: 168 }, { r: 24, g: 118, b: 84 }, sm);

    ctx.save();
    for (const f of this.fishes) {
      const sc = this.schools[f.schoolIdx];
      const wag = Math.sin(t * 7.5 + f.phase) * 2.4;
      const len = f.size;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(sc.dir, 1);
      ctx.rotate(Math.sin(t * 2.2 + f.phase) * 0.08);
      ctx.globalAlpha = vis * lerp(0.58, 0.65, sm);

      // 流线梭形鱼身
      ctx.beginPath();
      ctx.moveTo(len, 0);
      ctx.quadraticCurveTo(len * 0.15, -len * 0.36, -len * 0.85, wag * 0.35);
      ctx.lineTo(-len * 1.28, -len * 0.34 + wag);
      ctx.lineTo(-len * 1.06, wag * 0.6);
      ctx.lineTo(-len * 1.28, len * 0.34 + wag);
      ctx.lineTo(-len * 0.85, wag * 0.35);
      ctx.quadraticCurveTo(len * 0.15, len * 0.36, len, 0);
      ctx.closePath();

      ctx.fillStyle = rgbToCss(backCol, lerp(0.74, 0.24, sm));
      ctx.fill();
      ctx.strokeStyle = rgbToCss(bodyCol, lerp(0.75, 0.85, sm));
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 阳光斜射下的银鳞反光细线
      ctx.beginPath();
      ctx.moveTo(len * 0.65, -len * 0.08);
      ctx.lineTo(-len * 0.45, -len * 0.04);
      ctx.strokeStyle = `rgba(235, 253, 255, ${lerp(0.62, 0.35, sm)})`;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  private renderMiniJellies(
    ctx: CanvasRenderingContext2D,
    t: number,
    vis: number,
    sm: number
  ): void {
    const col = lerpColor({ r: 90, g: 232, b: 248 }, { r: 66, g: 245, b: 161 }, sm);
    const core = lerpColor({ r: 170, g: 136, b: 255 }, { r: 158, g: 255, b: 214 }, sm);

    for (const j of this.miniJellies) {
      const beat = Math.sin(t * 2.5 + j.phase);
      const rx = (34 + beat * 5) * j.scale;
      const ry = (23 - beat * 3) * j.scale;

      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.rotate(Math.sin(t * 0.9 + j.phase) * 0.16);
      ctx.globalAlpha = vis * 0.54;

      // 4 根纤细小触手
      for (let i = -1.5; i <= 1.5; i += 1) {
        const bx = i * rx * 0.34;
        ctx.beginPath();
        ctx.moveTo(bx, 2);
        const len = 56 * j.scale;
        ctx.quadraticCurveTo(
          bx + Math.sin(t * 2.8 + j.phase + i) * 6,
          len * 0.55,
          bx + Math.sin(t * 2.8 + j.phase + i - 1.2) * 8,
          len
        );
        ctx.strokeStyle = rgbToCss(i === -0.5 || i === 0.5 ? core : col, 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 半透明小伞盖
      ctx.beginPath();
      ctx.ellipse(0, 2, rx, ry, 0, Math.PI, 0);
      ctx.quadraticCurveTo(0, 6 * j.scale, -rx, 2);
      ctx.closePath();
      ctx.fillStyle = rgbToCss(col, lerp(0.24, 0.12, sm));
      ctx.fill();
      ctx.strokeStyle = rgbToCss(col, 0.78);
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.restore();
    }
  }

  private renderBubbles(ctx: CanvasRenderingContext2D, vis: number, sm: number): void {
    const col = lerpColor({ r: 185, g: 244, b: 255 }, { r: 96, g: 248, b: 182 }, sm);
    ctx.save();
    for (const b of this.bubbles) {
      ctx.strokeStyle = rgbToCss(col, 0.34 * vis);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(240, 253, 255, ${(0.55 * vis).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(0.6, b.r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
