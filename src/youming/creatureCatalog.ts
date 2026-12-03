/**
 * 深海五层发光生物图鉴数据与程序化发光标本动画引擎
 */

import { observeElementVisibility } from '../core/experience';
import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, hexToRgb, lerp, lerpColor, rgbToCss } from '../core/theme';
import { drawDeepCreatureMorphology } from './creatureMorphology';

export interface DeepCreature {
  id: string;
  zone: string;
  depthMeters: number; // 该层精准对标的深潜深度（米），与右上角压强深度计实时同步
  depthLabel: string;
  name: string;
  desc: string;
  pressure: string;
  glow: string;
  trait: string;
  primaryColor: string;
  secondaryColor: string;
}

export const DEEP_CREATURES: DeepCreature[] = [
  {
    id: 'aurelia',
    zone: '透光带 · 120 米',
    depthMeters: 120,
    depthLabel: '栖息深界：0 – 200 m',
    name: '黄金海月水母',
    desc: '通体近乎透明如琉璃，伞缘四叶马蹄形腺体在弱光下折射出冷冽青蓝微光，随洋流舒卷沉浮。',
    pressure: '1.3 MPa（约 13 倍大气压）',
    glow: '青蓝冷荧光 475nm',
    trait: '伞缘光敏节律搏动',
    primaryColor: '#48e6f5',
    secondaryColor: '#9b7dff',
  },
  {
    id: 'vampire',
    zone: '暮光带 · 850 米',
    depthMeters: 850,
    depthLabel: '栖息深界：600 – 1,200 m',
    name: '幽灵蛸（吸血鬼乌贼）',
    desc: '虽具远古头足类暗红披风与湛蓝巨眼，实则性情温驯。受惊时喷吐无数发光蓝色粘液微粒，化作“深海星云”迷惑天敌。',
    pressure: '8.6 MPa（约 85 倍大气压）',
    glow: '深蓝星云发光粘液',
    trait: '低氧区极低代谢生存',
    primaryColor: '#42b8ff',
    secondaryColor: '#e05378',
  },
  {
    id: 'angler',
    zone: '午夜带 · 2,400 米',
    depthMeters: 2400,
    depthLabel: '栖息深界：1,500 – 3,500 m',
    name: '深海灯笼鮟鱇',
    desc: '背鳍特化为悬于吻前的“钓竿”与共生发光细菌灯笼，在永恒黑暗的午夜带点亮诱饵之光。',
    pressure: '24.2 MPa（约 240 倍大气压）',
    glow: '共生荧光菌暖青光',
    trait: '发光诱捕与超大扩张颌骨',
    primaryColor: '#66f7c8',
    secondaryColor: '#ffbe55',
  },
  {
    id: 'dragonfish',
    zone: '深渊带 · 4,600 米',
    depthMeters: 4600,
    depthLabel: '栖息深界：3,500 – 6,000 m',
    name: '黑巨口发光鱼',
    desc: '体表漆黑如吸光天鹅绒，眼下生有罕见的远红光发光器，如同深海专属“夜视探照灯”，能照见猎物却不被察觉。',
    pressure: '46.5 MPa（约 460 倍大气压）',
    glow: '罕见深红光 705nm',
    trait: '红光隐秘夜视猎捕',
    primaryColor: '#ff5268',
    secondaryColor: '#46d8e8',
  },
  {
    id: 'snailfish',
    zone: '超深渊带 · 10,400 米',
    depthMeters: 10400,
    depthLabel: '栖息深界：7,000 – 10,900 m',
    name: '马里亚纳超深渊狮子鱼',
    desc: '地球已知栖息最深的脊椎动物，骨骼呈半透明柔韧软骨，体内富含氧化三甲胺以抵御万米深渊上千倍大气压。',
    pressure: '105.0 MPa（超千倍大气压）',
    glow: '半透明苍白微透光体',
    trait: '软骨耐压与超深渊极限演化',
    primaryColor: '#98f2ff',
    secondaryColor: '#6798ff',
  },
];

interface BioSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

/** 预生成固定数量的轻量深海浮游海洋雪，避免每帧分配堆内存 */
const MARINE_SNOW = Array.from({ length: 28 }, (_, i) => ({
  u: (i * 0.371 + 0.13) % 1,
  v: (i * 0.619 + 0.07) % 1,
  speed: 6 + (i % 5) * 3.2,
  r: 0.9 + (i % 3) * 0.55,
  phase: i * 1.13,
}));

export class CreatureStageRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private active: DeepCreature = DEEP_CREATURES[0];
  private sonarMix = 0;
  private revealAlpha = 1;
  private isVisible = true;

  // 活体深海舱指针感知状态：鼠标滑过/点击可逗引生物微偏并激发荧光星云微粒
  private pointer = { x: 0.5, y: 0.5, inside: false };
  private reactOffX = 0;
  private reactOffY = 0;
  private sparks: BioSpark[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化深海生物标本画布');
    this.ctx = ctx;

    this.bindInteractiveHabitat();
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
    });

    let alive = true;
    let rafId = 0;
    const loop = (now: number) => {
      if (!alive) return;
      if (this.isVisible) {
        this.revealAlpha = Math.min(1, this.revealAlpha + 0.06);
        this.updateHabitat();
        this.render(now * 0.001);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  private bindInteractiveHabitat(): void {
    const toLocal = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.canvas.width,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.canvas.height,
        nx: clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
        ny: clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1),
      };
    };

    this.canvas.addEventListener('pointermove', (e) => {
      const p = toLocal(e);
      this.pointer.x = p.nx;
      this.pointer.y = p.ny;
      this.pointer.inside = true;
      if (Math.random() < 0.45) {
        this.spawnSparks(p.x, p.y, 2, 0.9);
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const p = toLocal(e);
      // 点击观测舱惊起一团幽蓝生物荧光星云微粒
      this.spawnSparks(p.x, p.y, 18, 2.2);
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.inside = false;
    });
  }

  private spawnSparks(x: number, y: number, count: number, speedMul: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.5 + Math.random() * 1.9) * speedMul;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.35,
        r: 1.4 + Math.random() * 2.8,
        alpha: 0.72 + Math.random() * 0.25,
      });
    }
    if (this.sparks.length > 90) {
      this.sparks.splice(0, this.sparks.length - 90);
    }
  }

  private updateHabitat(): void {
    const targetX = this.pointer.inside ? (this.pointer.x - 0.5) * 44 : 0;
    const targetY = this.pointer.inside ? (this.pointer.y - 0.5) * 28 : 0;
    this.reactOffX = lerp(this.reactOffX, targetX, 0.06);
    this.reactOffY = lerp(this.reactOffY, targetY, 0.06);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.96;
      sp.vy *= 0.96;
      sp.alpha -= 0.016;
      if (sp.alpha <= 0.01) {
        this.sparks.splice(i, 1);
      }
    }
  }

  public setCreature(c: DeepCreature): void {
    if (this.active.id === c.id) return;
    this.active = c;
    this.revealAlpha = 0.12;
  }

  public setSonarMix(mix: number): void {
    this.sonarMix = clamp(mix, 0, 1);
  }

  private render(t: number): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const c = this.active;
    const sm = this.sonarMix;

    // 深海耐压观测舱径向暗角底色
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.62);
    bgGrad.addColorStop(
      0,
      rgbToCss(lerpColor({ r: 6, g: 24, b: 42 }, { r: 6, g: 34, b: 25 }, sm))
    );
    bgGrad.addColorStop(
      1,
      rgbToCss(lerpColor({ r: 2, g: 9, b: 18 }, { r: 2, g: 14, b: 11 }, sm))
    );
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 极轻观测舱声学标尺格线
    ctx.strokeStyle = rgbToCss(
      lerpColor({ r: 84, g: 180, b: 220 }, { r: 62, g: 242, b: 158 }, sm),
      lerp(0.06, 0.12, sm)
    );
    ctx.lineWidth = 1;
    for (let x = 44; x < w; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    const cx = w * 0.5 + Math.sin(t * 0.85) * 20 + this.reactOffX;
    const cy = h * 0.5 + Math.cos(t * 1.15) * 12 + this.reactOffY;
    const primaryRgb = lerpColor(hexToRgb(c.primaryColor), { r: 66, g: 245, b: 161 }, sm);
    const secondaryRgb = lerpColor(hexToRgb(c.secondaryColor), { r: 176, g: 255, b: 218 }, sm);

    // 缓慢下沉飘动的深海海洋雪微尘（零额外内存开销）
    for (const s of MARINE_SNOW) {
      const mx = ((s.u * w + Math.sin(t * 0.5 + s.phase) * 18) % w + w) % w;
      const my = ((s.v * h + t * s.speed) % h + h) % h;
      ctx.fillStyle = rgbToCss(primaryRgb, 0.14 + Math.sin(t * 1.6 + s.phase) * 0.06);
      ctx.beginPath();
      ctx.arc(mx, my, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 柔光环境光晕（随生物游动温和呼吸）
    const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, 195);
    aura.addColorStop(0, rgbToCss(primaryRgb, 0.2));
    aura.addColorStop(0.6, rgbToCss(secondaryRgb, 0.06));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 195, 0, Math.PI * 2);
    ctx.fill();

    // 渲染活体舱指针激发的生物荧光星云微粒
    for (const sp of this.sparks) {
      ctx.fillStyle = rgbToCss(primaryRgb, sp.alpha * 0.85);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 绘制高拟真程序化深海生物形态
    ctx.save();
    ctx.globalAlpha = this.revealAlpha;
    ctx.translate(cx, cy);
    drawDeepCreatureMorphology(c.id, {
      ctx,
      t,
      primaryRgb,
      secondaryRgb,
      sonarMix: sm,
    });
    ctx.restore();

    // 观测舱四角极简光学准星刻度
    ctx.strokeStyle = rgbToCss(primaryRgb, 0.24);
    ctx.lineWidth = 1.2;
    const m = 14;
    const arm = 12;
    ctx.beginPath();
    ctx.moveTo(m, m + arm);
    ctx.lineTo(m, m);
    ctx.lineTo(m + arm, m);
    ctx.moveTo(w - m - arm, m);
    ctx.lineTo(w - m, m);
    ctx.lineTo(w - m, m + arm);
    ctx.moveTo(m, h - m - arm);
    ctx.lineTo(m, h - m);
    ctx.lineTo(m + arm, h - m);
    ctx.moveTo(w - m - arm, h - m);
    ctx.lineTo(w - m, h - m);
    ctx.lineTo(w - m, h - m - arm);
    ctx.stroke();
  }
}
