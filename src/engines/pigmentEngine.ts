/**
 * 矿石颜料研色调色台物理引擎
 * 模拟八大古法矿石原石入钵、画圈研磨碎裂、水胶乳化漩涡混色及古色命名推演
 */

import { observeElementVisibility } from '../core/experience';
import { foleyAudio } from '../core/foleyAudio';
import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, hexToRgb, lerp, lerpColor, RgbColor, rgbToCss, rgbToHex } from '../core/theme';

export interface MineralSpecimen {
  id: string;
  name: string;
  mineral: string;
  hex: string;
  desc: string;
  usage: string;
}

export interface MixedPigmentResult {
  hex: string;
  rgb: RgbColor;
  name: string;
  desc: string;
  fineness: number; // 0 ~ 1
  ingredients: Array<{ specimen: MineralSpecimen; weight: number; percent: number }>;
}

interface GrainParticle {
  angle: number;
  dist: number;
  angularVel: number;
  size: number;
  color: RgbColor;
  alpha: number;
  dissolve: number; // 0 原晶 -> 1 细浆
}

export const MINERAL_SPECIMENS: MineralSpecimen[] = [
  {
    id: 'shiqing',
    name: '头青石青',
    mineral: '蓝铜矿 · 铜陵',
    hex: '#1c5368',
    desc: '色沉而艳，取自天然蓝铜矿，淘澄头遍为头青。',
    usage: '宜罩染峰巅峭壁与重彩远山。',
  },
  {
    id: 'shilv',
    name: '二绿石绿',
    mineral: '孔雀石 · 鄂东',
    hex: '#2f785c',
    desc: '苍翠明润，与石青并称青绿山水双璧，历千年不黯。',
    usage: '宜叠染山腰坡陀与苍翠峰林。',
  },
  {
    id: 'zheshi',
    name: '古法赭石',
    mineral: '赤铁矿 · 宣化',
    hex: '#9d5b34',
    desc: '温厚暖褐，常作青绿打底或山麓坡石烘托。',
    usage: '宜打底暖坡、树干及夕照山脚。',
  },
  {
    id: 'tenghuang',
    name: '明润藤黄',
    mineral: '海藤脂 · 岭南',
    hex: '#c99b2e',
    desc: '澄黄透亮，与石青相和可得草绿、嫩柳诸多青碧。',
    usage: '宜调合嫩绿、秋叶与浅绛提亮。',
  },
  {
    id: 'zhusha',
    name: '辰州朱砂',
    mineral: '辰砂矿 · 湘西',
    hex: '#b03428',
    desc: '正赤沈稳，古人以之点染霜叶、殿宇及篆刻印泥。',
    usage: '宜点红枫、楼阁飞檐与点睛人物。',
  },
  {
    id: 'songyan',
    name: '徽州松烟',
    mineral: '古松烟炱 · 徽州',
    hex: '#222b32',
    desc: '质轻墨乌无浮光，入水渗化清逸，墨分五色之宗。',
    usage: '宜勾勒山骨皴擦、点苔与夜江泼墨。',
  },
  {
    id: 'gefen',
    name: '胡粉蛤白',
    mineral: '古海蛤壳 · 浙东',
    hex: '#ebe5d3',
    desc: '温润乳白，入石青石绿则出天青、粉绿之雅调。',
    usage: '宜提亮烟岚云气、寒雪及淡青粉绿。',
  },
  {
    id: 'nijin',
    name: '冷光泥金',
    mineral: '赤金箔 · 金陵',
    hex: '#c9a34e',
    desc: '细研金箔入胶成泥，勾勒峰脊则生“金碧山水”气象。',
    usage: '宜勾描峰脊流光与朝暾霞辉。',
  },
];

export class PigmentMortarEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: GrainParticle[] = [];
  private weights = new Map<string, number>();

  private fineness = 0.25;
  private moisture = 0.45;
  private themeMix = 0;

  private pestle = {
    x: 230,
    y: 230,
    targetX: 230,
    targetY: 230,
    active: false,
    speed: 0,
  };

  private autoGrindUntil = 0;
  private autoAngle = 0;
  private rafId: number | null = null;
  private isVisible = true;
  private lastTime = 0;
  private onChange?: (result: MixedPigmentResult) => void;

  constructor(canvas: HTMLCanvasElement, onChange?: (result: MixedPigmentResult) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('无法初始化青瓷研钵画布上下文');
    }
    this.ctx = context;
    this.onChange = onChange;

    this.bindEvents();
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
      if (vis) this.lastTime = performance.now();
    });
    registerScopeCleanup(() => {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    });
    // 初始预置一味经典的“头青 + 二绿”青绿配方，打开展厅即赏心悦目
    this.addMineral('shiqing', 1.1);
    this.addMineral('shilv', 1.4);
    this.fineness = 0.56;
    this.emitChange();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setThemeMix(mix: number): void {
    this.themeMix = clamp(mix, 0, 1);
  }

  /** 向研钵投入指定矿石原晶 */
  public addMineral(id: string, amount = 1): void {
    const spec = MINERAL_SPECIMENS.find((m) => m.id === id);
    if (!spec) return;

    const current = this.weights.get(id) ?? 0;
    this.weights.set(id, current + amount);

    // 新投入原石会略微降低当前研细度，鼓励再次画圈研磨
    this.fineness = Math.max(0.14, this.fineness * 0.78);
    const rgb = hexToRgb(spec.hex);

    const spawnCount = 26;
    for (let i = 0; i < spawnCount; i++) {
      this.particles.push({
        angle: Math.random() * Math.PI * 2,
        dist: 12 + Math.random() * 98,
        angularVel: (Math.random() - 0.5) * 0.4,
        size: 3.5 + Math.random() * 5.2,
        color: {
          r: clamp(rgb.r + (Math.random() - 0.5) * 26, 0, 255),
          g: clamp(rgb.g + (Math.random() - 0.5) * 26, 0, 255),
          b: clamp(rgb.b + (Math.random() - 0.5) * 26, 0, 255),
        },
        alpha: 0.9,
        dissolve: 0,
      });
    }

    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
    this.emitChange();
  }

  /** 点水入胶，提高浆液光泽与流动性 */
  public addWaterAndGlue(): void {
    this.moisture = clamp(this.moisture + 0.22, 0.2, 1);
    for (const p of this.particles) {
      p.angularVel += 1.4 + Math.random() * 1.2;
    }
    this.emitChange();
  }

  /** 启动 2.4 秒慢火自动研磨动画 */
  public triggerAutoGrind(): void {
    this.autoGrindUntil = performance.now() + 2400;
  }

  /** 清空研钵 */
  public clearMortar(): void {
    this.weights.clear();
    this.particles = [];
    this.fineness = 0;
    this.moisture = 0.35;
    this.emitChange();
  }

  /** 获取当前混合出的特调色结果 */
  public getResult(): MixedPigmentResult {
    let totalWeight = 0;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    const list: Array<{ specimen: MineralSpecimen; weight: number; percent: number }> = [];
    for (const [id, weight] of this.weights.entries()) {
      const spec = MINERAL_SPECIMENS.find((m) => m.id === id);
      if (!spec || weight <= 0) continue;
      totalWeight += weight;
      const rgb = hexToRgb(spec.hex);
      rSum += rgb.r * weight;
      gSum += rgb.g * weight;
      bSum += rgb.b * weight;
      list.push({ specimen: spec, weight, percent: 0 });
    }

    if (totalWeight <= 0) {
      return {
        hex: '#D9D1BE',
        rgb: { r: 217, g: 209, b: 190 },
        name: '空钵清露',
        desc: '研钵尚空，请自左侧标本匣点选一至三味古矿原石入钵。',
        fineness: 0,
        ingredients: [],
      };
    }

    list.sort((a, b) => b.weight - a.weight);
    for (const item of list) {
      item.percent = Math.round((item.weight / totalWeight) * 100);
    }

    // 研磨越细、水胶越润，色彩越显温润微透
    const baseRgb: RgbColor = {
      r: Math.round(rSum / totalWeight),
      g: Math.round(gSum / totalWeight),
      b: Math.round(bSum / totalWeight),
    };
    const glazeLift = this.fineness * 0.08 + this.moisture * 0.05;
    const finalRgb = lerpColor(baseRgb, { r: 245, g: 240, b: 226 }, glazeLift * 0.35);

    const { name, desc } = this.derivePoeticColorName(list, finalRgb);

    return {
      hex: rgbToHex(finalRgb),
      rgb: finalRgb,
      name,
      desc,
      fineness: this.fineness,
      ingredients: list,
    };
  }

  private derivePoeticColorName(
    ingredients: Array<{ specimen: MineralSpecimen; weight: number; percent: number }>,
    rgb: RgbColor
  ): { name: string; desc: string } {
    const ids = new Set(ingredients.map((i) => i.specimen.id));
    if (ingredients.length === 1) {
      const s = ingredients[0].specimen;
      return { name: s.name, desc: `${s.desc}${s.usage}` };
    }
    if (ids.has('shiqing') && ids.has('shilv') && ids.has('nijin')) {
      return { name: '金碧千里青', desc: '青绿融金，华贵沉厚，正合北宋金碧山水之盛景。' };
    }
    if (ids.has('shiqing') && ids.has('shilv')) {
      return { name: '苍岚青绿', desc: '石青与石绿调和，山光水色相映，最宜叠染重峦峰巅。' };
    }
    if (ids.has('shiqing') && ids.has('tenghuang')) {
      return { name: '春山柳碧', desc: '石青入藤黄化作明润草碧，最宜早春山坡与远林。' };
    }
    if (ids.has('shiqing') && ids.has('gefen')) {
      return { name: '雨过天青', desc: '蛤粉柔化头青，清澄雅致如汝窑天青，宜染云天。' };
    }
    if (ids.has('shilv') && ids.has('zheshi')) {
      return { name: '秋壑苍苔', desc: '青绿与赭石相融，呈现古朴深秋林壑质感。' };
    }
    if (ids.has('zheshi') && ids.has('zhusha')) {
      return { name: '丹霞绛赭', desc: '赤铁与辰砂相映，温润艳而不俗，宜染霜林夕照。' };
    }
    if (ids.has('songyan') && (ids.has('shiqing') || ids.has('shilv'))) {
      return { name: '寒江墨青', desc: '松烟沉郁佐以矿石幽青，最宜暮霭寒江与雨后远山。' };
    }
    if (ids.has('nijin') && ids.has('zheshi')) {
      return { name: '泥金古铜', desc: '赤金佐赭，古韵流光，极宜题额装点与落日峰脊。' };
    }

    // 兜底按色相特征雅命名
    if (rgb.g > rgb.r && rgb.g >= rgb.b) {
      return { name: '烟岫翠微', desc: '多味古矿调和成翠，色泽清润，宜点染层峦绿意。' };
    }
    if (rgb.b > rgb.r && rgb.b > rgb.g) {
      return { name: '远峰黛青', desc: '冷韵悠远，青黛沉静，最宜表现深远山影与暮空。' };
    }
    if (rgb.r > rgb.g + 28) {
      return { name: '晚照朱赭', desc: '暖意融融，丹赭相谐，宜作霞光与霜叶设色。' };
    }
    return { name: '古绢素墨', desc: '诸石中和，淡雅含蓄，宜作宣纸淡渲与题跋墨韵。' };
  }

  private emitChange(): void {
    this.onChange?.(this.getResult());
  }

  private bindEvents(): void {
    const getPos = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      const pos = getPos(e);
      this.pestle.active = true;
      this.pestle.targetX = pos.x;
      this.pestle.targetY = pos.y;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pestle.active) return;
      const pos = getPos(e);
      const cx = this.canvas.width / 2;
      const cy = this.canvas.height / 2;
      const dx = pos.x - cx;
      const dy = pos.y - cy;
      const maxR = this.canvas.width * 0.31;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        this.pestle.targetX = cx + (dx / dist) * maxR;
        this.pestle.targetY = cy + (dy / dist) * maxR;
      } else {
        this.pestle.targetX = pos.x;
        this.pestle.targetY = pos.y;
      }
    });

    const release = () => {
      this.pestle.active = false;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  private loop = (now: number): void => {
    if (this.isVisible) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt, now);
      this.render();
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;

    const isAuto = now < this.autoGrindUntil;
    if (isAuto) {
      this.autoAngle += dt * 4.8;
      const orbitR = 54 + Math.sin(this.autoAngle * 0.5) * 18;
      this.pestle.targetX = cx + Math.cos(this.autoAngle) * orbitR;
      this.pestle.targetY = cy + Math.sin(this.autoAngle) * orbitR;
    }

    const prevX = this.pestle.x;
    const prevY = this.pestle.y;
    this.pestle.x = lerp(this.pestle.x, this.pestle.targetX, 0.25);
    this.pestle.y = lerp(this.pestle.y, this.pestle.targetY, 0.25);
    const moveSpeed = Math.hypot(this.pestle.x - prevX, this.pestle.y - prevY) / Math.max(dt, 0.008);
    this.pestle.speed = moveSpeed;

    const grinding = (this.pestle.active || isAuto) && moveSpeed > 18 && this.weights.size > 0;
    const mixedRgb = this.getResult().rgb;

    if (grinding) {
      foleyAudio.playGrindGrain();
      const prevFineness = this.fineness;
      this.fineness = clamp(this.fineness + dt * Math.min(0.32, moveSpeed * 0.00055), 0, 1);
      if (Math.floor(prevFineness * 50) !== Math.floor(this.fineness * 50)) {
        this.emitChange();
      }
    }

    // 更新矿石颗粒旋转、碎裂与同化融合
    for (const p of this.particles) {
      const px = cx + Math.cos(p.angle) * p.dist;
      const py = cy + Math.sin(p.angle) * p.dist;

      if (grinding) {
        const dPestle = Math.hypot(px - this.pestle.x, py - this.pestle.y);
        if (dPestle < 72) {
          p.angularVel += (1 - dPestle / 72) * 3.8 * dt;
          p.size = Math.max(1.3, p.size - dt * 1.45);
          p.dissolve = clamp(p.dissolve + dt * 0.75, 0, 1);
          p.color = lerpColor(p.color, mixedRgb, dt * 1.8);
        } else {
          p.angularVel += 0.9 * dt;
        }
      }

      p.angle += p.angularVel * dt;
      p.angularVel *= 0.96;
      // 研磨时颗粒逐步向中心汇聚成细腻浆涡
      const targetDist = lerp(p.dist, 24 + (p.dist % 76), dt * (grinding ? 0.8 : 0.1));
      p.dist = clamp(targetDist, 8, this.canvas.width * 0.34);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const size = this.canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const outerR = size * 0.46;
    const innerR = size * 0.38;
    const mix = this.themeMix;
    const result = this.getResult();

    ctx.clearRect(0, 0, size, size);

    // 1. 青瓷研钵外壁阴影与釉面轮廓（连续插值无跳变）
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    const rimGrad = ctx.createRadialGradient(cx - 45, cy - 45, outerR * 0.25, cx, cy, outerR);
    rimGrad.addColorStop(0, rgbToCss(lerpColor({ r: 233, g: 229, b: 214 }, { r: 42, g: 57, b: 69 }, mix)));
    rimGrad.addColorStop(0.75, rgbToCss(lerpColor({ r: 207, g: 214, b: 204 }, { r: 28, g: 40, b: 50 }, mix)));
    rimGrad.addColorStop(0.93, rgbToCss(lerpColor({ r: 168, g: 181, b: 171 }, { r: 19, g: 28, b: 36 }, mix)));
    rimGrad.addColorStop(1, rgbToCss(lerpColor({ r: 122, g: 138, b: 128 }, { r: 9, g: 14, b: 20 }, mix)));
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // 2. 研钵内凹瓷底（连续插值无跳变）
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    const bowlGrad = ctx.createRadialGradient(cx + 26, cy + 28, innerR * 0.1, cx, cy, innerR);
    bowlGrad.addColorStop(0, rgbToCss(lerpColor({ r: 244, g: 240, b: 228 }, { r: 35, g: 49, b: 61 }, mix)));
    bowlGrad.addColorStop(0.75, rgbToCss(lerpColor({ r: 226, g: 222, b: 203 }, { r: 23, g: 34, b: 44 }, mix)));
    bowlGrad.addColorStop(1, rgbToCss(lerpColor({ r: 191, g: 198, b: 186 }, { r: 14, g: 22, b: 29 }, mix)));
    ctx.fillStyle = bowlGrad;
    ctx.fill();
    ctx.clip();

    // 3. 已研开的矿石色浆流体层
    if (this.weights.size > 0) {
      const slurryR = innerR * (0.48 + this.fineness * 0.34 + this.moisture * 0.1);
      const slurryGrad = ctx.createRadialGradient(cx, cy, slurryR * 0.08, cx, cy, slurryR);
      const slurryAlpha = clamp(0.26 + this.fineness * 0.68, 0.24, 0.92);
      slurryGrad.addColorStop(0, rgbToCss(result.rgb, slurryAlpha));
      slurryGrad.addColorStop(0.72, rgbToCss(result.rgb, slurryAlpha * 0.72));
      slurryGrad.addColorStop(1, rgbToCss(result.rgb, 0));
      ctx.fillStyle = slurryGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, slurryR, 0, Math.PI * 2);
      ctx.fill();

      // 旋转色浆同心丝缕纹理
      ctx.strokeStyle = rgbToCss(lerpColor(result.rgb, { r: 255, g: 250, b: 238 }, 0.28), 0.22 * this.fineness);
      ctx.lineWidth = 2.2;
      for (let ring = 0; ring < 4; ring++) {
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          slurryR * (0.28 + ring * 0.16),
          this.autoAngle + ring * 1.4,
          this.autoAngle + ring * 1.4 + Math.PI * 1.25
        );
        ctx.stroke();
      }
    }

    // 4. 矿石颗粒结晶群
    for (const p of this.particles) {
      const x = cx + Math.cos(p.angle) * p.dist;
      const y = cy + Math.sin(p.angle) * p.dist;
      ctx.fillStyle = rgbToCss(p.color, lerp(0.92, 0.56, p.dissolve));
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 青白玉研杵头部阴影与玉质高光
    const px = this.pestle.x;
    const py = this.pestle.y;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(px + 9, py + 11, 24, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    const pestleGrad = ctx.createRadialGradient(px - 8, py - 8, 3, px, py, 26);
    pestleGrad.addColorStop(0, '#fbf8ee');
    pestleGrad.addColorStop(0.55, '#dcd8c7');
    pestleGrad.addColorStop(1, '#9ea59a');
    ctx.fillStyle = pestleGrad;
    ctx.beginPath();
    ctx.arc(px, py, 24, 0, Math.PI * 2);
    ctx.fill();

    // 杵底沾染的微量颜料边缘
    if (this.weights.size > 0) {
      ctx.strokeStyle = rgbToCss(result.rgb, 0.55);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 22.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // 钵口精致描金细圈
    ctx.strokeStyle = rgbToCss(
      lerpColor({ r: 184, g: 145, b: 70 }, { r: 210, g: 178, b: 112 }, mix),
      lerp(0.42, 0.28, mix)
    );
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}
