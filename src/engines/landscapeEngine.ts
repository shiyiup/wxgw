/**
 * 首屏实时分形动态青绿山水长卷引擎
 * 支持：
 * 1. 多层 Ridged 分形青绿群峰 + 披麻皴肌理 + 积雪峰巅
 * 2. 「绢本青绿 / 寒江夜墨」整页同步交叉淡化渲染
 * 3. 十二时辰日出月落天光推演与晴/雾/雨/雪四象天气
 * 4. 鼠标挥手拨开山岚云雾 + 轻点江面激起阻尼水墨涟漪
 * 5. 江面倒影、孤舟渔火与远空飞鸟动态细节
 */

import { observeElementVisibility } from '../core/experience';
import { registerScopeCleanup } from '../core/lifecycle';
import { FractalNoise } from '../core/noise';
import { clamp, lerp, lerpColor, RgbColor, rgbToCss } from '../core/theme';

export type WeatherType = 'clear' | 'mist' | 'rain' | 'snow';

export interface LandscapeState {
  hour: number; // 0 ~ 24
  autoTime: boolean;
  weather: WeatherType;
  autoRoam: boolean;
  themeMix: number; // 0 = 绢本青绿, 1 = 寒江夜墨
}

interface MistPuff {
  x: number;
  yRatio: number;
  layer: number; // 1 ~ 4，决定穿插在哪层山脉之前
  radius: number;
  baseSpeed: number;
  vx: number;
  vy: number;
  offsetX: number;
  offsetY: number;
  alpha: number;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  speed: number;
}

interface PrecipParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface Bird {
  x: number;
  yRatio: number;
  speed: number;
  wingPhase: number;
  scale: number;
}

interface PeakLayerConfig {
  depth: number; // 0 远 ~ 1 近
  baseY: number; // 山脚相对高度
  amp: number; // 山峰高度振幅
  freq: number; // 水平频率
  parallax: number; // 视差滚动速率
  seedOffset: number;
  dayTop: RgbColor;
  dayMid: RgbColor;
  dayBase: RgbColor;
  nightTop: RgbColor;
  nightMid: RgbColor;
  nightBase: RgbColor;
  outlineAlpha: number;
  drawCunfa: boolean; // 是否绘制皴法山纹
}

const PEAK_LAYERS: PeakLayerConfig[] = [
  {
    depth: 0.12,
    baseY: 0.49,
    amp: 0.21,
    freq: 0.00145,
    parallax: 0.14,
    seedOffset: 11.4,
    dayTop: { r: 108, g: 148, b: 147 },
    dayMid: { r: 152, g: 175, b: 162 },
    dayBase: { r: 221, g: 214, b: 193 },
    nightTop: { r: 34, g: 51, b: 64 },
    nightMid: { r: 24, g: 37, b: 48 },
    nightBase: { r: 17, g: 26, b: 36 },
    outlineAlpha: 0.14,
    drawCunfa: false,
  },
  {
    depth: 0.3,
    baseY: 0.54,
    amp: 0.24,
    freq: 0.00185,
    parallax: 0.25,
    seedOffset: 27.8,
    dayTop: { r: 58, g: 114, b: 114 },
    dayMid: { r: 99, g: 145, b: 121 },
    dayBase: { r: 194, g: 178, b: 142 },
    nightTop: { r: 29, g: 47, b: 60 },
    nightMid: { r: 21, g: 34, b: 45 },
    nightBase: { r: 14, g: 23, b: 32 },
    outlineAlpha: 0.22,
    drawCunfa: false,
  },
  {
    depth: 0.52,
    baseY: 0.59,
    amp: 0.26,
    freq: 0.0022,
    parallax: 0.42,
    seedOffset: 54.2,
    dayTop: { r: 28, g: 88, b: 96 },
    dayMid: { r: 58, g: 118, b: 92 },
    dayBase: { r: 172, g: 132, b: 88 },
    nightTop: { r: 23, g: 39, b: 51 },
    nightMid: { r: 17, g: 29, b: 39 },
    nightBase: { r: 12, g: 20, b: 28 },
    outlineAlpha: 0.32,
    drawCunfa: true,
  },
  {
    depth: 0.76,
    baseY: 0.645,
    amp: 0.24,
    freq: 0.00255,
    parallax: 0.66,
    seedOffset: 88.6,
    dayTop: { r: 19, g: 73, b: 84 },
    dayMid: { r: 44, g: 102, b: 78 },
    dayBase: { r: 150, g: 102, b: 63 },
    nightTop: { r: 16, g: 28, b: 38 },
    nightMid: { r: 12, g: 21, b: 30 },
    nightBase: { r: 9, g: 15, b: 22 },
    outlineAlpha: 0.44,
    drawCunfa: true,
  },
  {
    depth: 0.96,
    baseY: 0.695,
    amp: 0.175,
    freq: 0.0031,
    parallax: 0.94,
    seedOffset: 131.3,
    dayTop: { r: 15, g: 59, b: 68 },
    dayMid: { r: 34, g: 82, b: 63 },
    dayBase: { r: 114, g: 77, b: 48 },
    nightTop: { r: 11, g: 19, b: 27 },
    nightMid: { r: 9, g: 15, b: 22 },
    nightBase: { r: 7, g: 11, b: 17 },
    outlineAlpha: 0.56,
    drawCunfa: true,
  },
];

export class LandscapeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private noise = new FractalNoise(1113);

  private width = 1280;
  private height = 720;
  private dpr = 1;

  private state: LandscapeState = {
    hour: 8.5,
    autoTime: true,
    weather: 'clear',
    autoRoam: true,
    themeMix: 0,
  };

  private scrollOffset = 0;
  private lastTime = 0;
  private rafId: number | null = null;
  private isVisible = true;
  private onStateUpdate?: (state: LandscapeState) => void;

  // 鼠标交互状态
  private pointer = {
    x: -999,
    y: -999,
    vx: 0,
    vy: 0,
    active: false,
    lastRippleAt: 0,
  };

  // 动态元素池
  private mistPuffs: MistPuff[] = [];
  private ripples: WaterRipple[] = [];
  private precip: PrecipParticle[] = [];
  private birds: Bird[] = [];
  private boatX = 0.34;
  private stars: Array<{ x: number; y: number; r: number; twinkle: number }> = [];

  constructor(canvas: HTMLCanvasElement, onStateUpdate?: (state: LandscapeState) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('无法初始化首屏青绿山水画布渲染上下文');
    }
    this.ctx = context;
    this.onStateUpdate = onStateUpdate;

    this.resize();
    this.initEntities();
    this.bindEvents();
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
      if (vis) this.lastTime = performance.now();
    });
    registerScopeCleanup(() => {
      this.stop();
      window.removeEventListener('resize', this.resize);
    });
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getState(): LandscapeState {
    return { ...this.state };
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public setThemeMix(mix: number): void {
    this.state.themeMix = clamp(mix, 0, 1);
  }

  public setHour(hour: number): void {
    this.state.hour = ((hour % 24) + 24) % 24;
  }

  public setAutoTime(enabled: boolean): void {
    this.state.autoTime = enabled;
  }

  public setWeather(weather: WeatherType): void {
    this.state.weather = weather;
    this.rebuildPrecip();
  }

  public setAutoRoam(enabled: boolean): void {
    this.state.autoRoam = enabled;
  }

  /** 随机重建山川分形种子，另起新卷 */
  public reseedPeaks(): void {
    const newSeed = Math.floor(Math.random() * 90000) + 100;
    this.noise.reseed(newSeed);
    this.scrollOffset += 240;
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(420, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private initEntities(): void {
    this.mistPuffs = [];
    for (let i = 0; i < 42; i++) {
      this.mistPuffs.push({
        x: Math.random() * this.width * 1.4 - this.width * 0.2,
        yRatio: 0.42 + Math.random() * 0.28,
        layer: 1 + (i % 4),
        radius: 95 + Math.random() * 145,
        baseSpeed: 6 + Math.random() * 12,
        vx: 0,
        vy: 0,
        offsetX: 0,
        offsetY: 0,
        alpha: 0.14 + Math.random() * 0.18,
      });
    }

    this.birds = [];
    for (let i = 0; i < 6; i++) {
      this.birds.push({
        x: Math.random() * this.width,
        yRatio: 0.14 + Math.random() * 0.18,
        speed: 14 + Math.random() * 14,
        wingPhase: Math.random() * Math.PI * 2,
        scale: 0.7 + Math.random() * 0.55,
      });
    }

    this.stars = [];
    for (let i = 0; i < 72; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.44,
        r: 0.6 + Math.random() * 1.3,
        twinkle: Math.random() * Math.PI * 2,
      });
    }

    this.rebuildPrecip();
  }

  private rebuildPrecip(): void {
    this.precip = [];
    if (this.state.weather === 'rain') {
      for (let i = 0; i < 150; i++) {
        this.precip.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: -95 - Math.random() * 45,
          vy: 420 + Math.random() * 240,
          size: 12 + Math.random() * 16,
          alpha: 0.16 + Math.random() * 0.22,
        });
      }
    } else if (this.state.weather === 'snow') {
      for (let i = 0; i < 120; i++) {
        this.precip.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: -16 + Math.random() * 32,
          vy: 26 + Math.random() * 42,
          size: 1.4 + Math.random() * 2.8,
          alpha: 0.35 + Math.random() * 0.5,
        });
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);

    const handleMove = (clientX: number, clientY: number) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = clientX - rect.left;
      const ny = clientY - rect.top;
      this.pointer.vx = this.pointer.active ? nx - this.pointer.x : 0;
      this.pointer.vy = this.pointer.active ? ny - this.pointer.y : 0;
      this.pointer.x = nx;
      this.pointer.y = ny;
      this.pointer.active = true;

      // 在江面区域滑动鼠标时生出细腻水墨涟漪
      const waterLine = this.height * 0.695;
      const now = performance.now();
      if (ny > waterLine && now - this.pointer.lastRippleAt > 95) {
        this.spawnRipple(nx, ny, 52 + Math.random() * 44);
        this.pointer.lastRippleAt = now;
      }
    };

    this.canvas.addEventListener('pointermove', (e) => {
      handleMove(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      handleMove(e.clientX, e.clientY);
      if (ny > this.height * 0.68) {
        this.spawnRipple(nx, ny, 95 + Math.random() * 45);
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointer.active = false;
      this.pointer.vx = 0;
      this.pointer.vy = 0;
    });
  }

  private spawnRipple(x: number, y: number, maxRadius: number): void {
    if (this.ripples.length > 34) {
      this.ripples.shift();
    }
    this.ripples.push({
      x,
      y,
      radius: 4,
      maxRadius,
      alpha: 0.55,
      speed: 28 + Math.random() * 18,
    });
  }

  private loop = (now: number): void => {
    if (this.isVisible) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt, now);
      this.render(now);
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number, now: number): void {
    if (this.state.autoTime) {
      // 柔和缓慢地推演十二时辰
      this.state.hour = (this.state.hour + dt * 0.24) % 24;
      this.onStateUpdate?.(this.state);
    }

    if (this.state.autoRoam) {
      this.scrollOffset += dt * 19;
    }

    // 鼠标速度阻尼
    this.pointer.vx *= 0.88;
    this.pointer.vy *= 0.88;

    // 更新云岚与鼠标拨雾物理场
    const weatherSpeedFactor = this.state.weather === 'rain' ? 1.85 : this.state.weather === 'mist' ? 0.72 : 1;
    for (const puff of this.mistPuffs) {
      puff.x += puff.baseSpeed * weatherSpeedFactor * dt;
      if (puff.x - puff.radius > this.width + 120) {
        puff.x = -puff.radius - 60;
      }

      const py = puff.yRatio * this.height + puff.offsetY;
      const px = puff.x + puff.offsetX;

      if (this.pointer.active) {
        const dx = px - this.pointer.x;
        const dy = py - this.pointer.y;
        const dist = Math.hypot(dx, dy);
        const repelRadius = 185;
        if (dist < repelRadius && dist > 1) {
          const force = (1 - dist / repelRadius) * 260;
          puff.vx += ((dx / dist) * force + this.pointer.vx * 5.2) * dt;
          puff.vy += ((dy / dist) * force * 0.55 + this.pointer.vy * 3.5) * dt;
        }
      }

      // 弹性回位与粘滞阻尼，使拨开的烟岚徐徐合拢
      puff.vx += -puff.offsetX * 1.45 * dt;
      puff.vy += -puff.offsetY * 1.85 * dt;
      puff.vx *= 0.91;
      puff.vy *= 0.91;
      puff.offsetX += puff.vx * dt * 8;
      puff.offsetY += puff.vy * dt * 8;
    }

    // 更新江面涟漪
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.radius += r.speed * dt;
      r.alpha = Math.max(0, (1 - r.radius / r.maxRadius) * 0.55);
      if (r.radius >= r.maxRadius) {
        this.ripples.splice(i, 1);
      }
    }

    // 潇雨天气在江面随机溅起雨点涟漪
    if (this.state.weather === 'rain' && Math.random() < 0.24) {
      const waterTop = this.height * 0.7;
      this.spawnRipple(
        Math.random() * this.width,
        waterTop + Math.random() * (this.height - waterTop - 16),
        18 + Math.random() * 24
      );
    }

    // 更新孤舟与飞鸟
    this.boatX += dt * 0.0085;
    if (this.boatX > 1.12) {
      this.boatX = -0.12;
    }

    for (const bird of this.birds) {
      bird.x += bird.speed * dt;
      bird.wingPhase += dt * 5.2;
      if (bird.x > this.width + 60) {
        bird.x = -50;
        bird.yRatio = 0.13 + Math.random() * 0.17;
      }
    }

    // 更新雨雪粒子
    if (this.state.weather === 'rain' || this.state.weather === 'snow') {
      for (const p of this.precip) {
        if (this.state.weather === 'snow') {
          p.x += (p.vx + Math.sin(now * 0.0015 + p.y * 0.02) * 18) * dt;
          p.y += p.vy * dt;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        if (p.y > this.height + 20) {
          p.y = -20;
          p.x = Math.random() * (this.width + 180);
        }
        if (p.x < -40) {
          p.x = this.width + 40;
        }
      }
    }
  }

  /** 根据时辰计算昼夜光照因子（0 = 深夜，1 = 朗日正午）与朝霞夕照暖度 */
  private getLightingFactors(): { daylight: number; twilight: number; sunAngle: number } {
    const h = this.state.hour;
    // 太阳真实穹顶相位：6点东升(0)、12点中天(π/2)、18点西落(π)、24点子夜(3π/2)
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const rawSun = Math.sin(sunAngle);
    const daylight = clamp((rawSun + 0.22) / 1.22, 0, 1);

    // 卯辰交替与申酉交替呈现温润朝霞或残阳金晖
    const dawnGlow = Math.exp(-Math.pow((h - 6.2) / 1.65, 2));
    const duskGlow = Math.exp(-Math.pow((h - 17.8) / 1.75, 2));
    const twilight = clamp(dawnGlow + duskGlow, 0, 1);

    return {
      daylight,
      twilight,
      sunAngle,
    };
  }

  /** 计算天体在天穹穹顶圆弧上的连续坐标与地平线渐隐可见度（东升西落、无卡边无瞬移） */
  private sampleCelestialArc(
    angle: number,
    w: number,
    waterLine: number
  ): { x: number; y: number; elevation: number; visibility: number } {
    const midX = w * 0.5;
    const rx = w * 0.37;
    const horizonY = waterLine * 0.77; // 隐于远峰脊线之后，呈现跃峰东升与沉岫西落
    const zenithY = waterLine * 0.16;
    const ry = horizonY - zenithY;

    const elev = Math.sin(angle);
    const x = midX - Math.cos(angle) * rx;
    const y = horizonY - elev * ry;

    // 使用 smoothstep 在地平线附近丝滑渐现与沉隐
    const t = clamp((elev + 0.14) / 0.34, 0, 1);
    const visibility = t * t * (3 - 2 * t);
    return { x, y, elevation: elev, visibility };
  }

  private render(now: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const waterLine = h * 0.695;
    const mix = this.state.themeMix;
    const { daylight, twilight, sunAngle } = this.getLightingFactors();

    // 1. 绘天空与古绢/寒墨渐变底色
    this.renderSky(ctx, w, waterLine, mix, daylight, twilight);

    // 2. 绘星辰与连续天穹轨迹旭日/皓月（支持明暗切换原地平滑化日为月）
    this.renderCelestial(ctx, w, waterLine, mix, daylight, twilight, sunAngle, now);

    // 3. 绘远空飞鸟
    this.renderBirds(ctx, mix, daylight);

    // 4. 分层绘 5 重分形青绿群峰 + 层间可拨动烟岚云雾
    const peakProfiles: number[][] = [];
    for (let i = 0; i < PEAK_LAYERS.length; i++) {
      const profile = this.renderPeakLayer(ctx, PEAK_LAYERS[i], w, h, mix, daylight, twilight, now);
      peakProfiles.push(profile);
      this.renderMistLayer(ctx, i + 1, mix, daylight);
    }

    // 5. 绘江面、倒影、天体水光、孤舟蓑笠与动态涟漪
    this.renderRiver(ctx, w, h, waterLine, mix, daylight, twilight, sunAngle, peakProfiles, now);

    // 6. 绘雨雪天象
    if (this.state.weather === 'rain' || this.state.weather === 'snow') {
      this.renderPrecipitation(ctx, mix);
    }

    // 7. 画面四角极轻微绢卷晕暗边，提升博物馆画幅聚气感
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.34,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.76
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(
      1,
      rgbToCss(lerpColor({ r: 92, g: 74, b: 43 }, { r: 4, g: 9, b: 14 }, mix), lerp(0.16, 0.38, mix))
    );
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  private renderSky(
    ctx: CanvasRenderingContext2D,
    w: number,
    waterLine: number,
    mix: number,
    daylight: number,
    twilight: number
  ): void {
    // 昼境天空色系随十二时辰演进
    const dayNoonTop: RgbColor = { r: 214, g: 218, b: 201 };
    const dayNoonHorizon: RgbColor = { r: 244, g: 235, b: 211 };

    const dayNightTop: RgbColor = { r: 39, g: 58, b: 68 };
    const dayNightHorizon: RgbColor = { r: 109, g: 121, b: 118 };

    const twilightGlow: RgbColor = { r: 230, g: 171, b: 118 };

    let qTop = lerpColor(dayNightTop, dayNoonTop, daylight);
    let qBot = lerpColor(dayNightHorizon, dayNoonHorizon, daylight);
    qBot = lerpColor(qBot, twilightGlow, twilight * 0.58);

    // 寒江夜墨天色系
    const yemoTop: RgbColor = lerpColor({ r: 8, g: 14, b: 22 }, { r: 19, g: 31, b: 43 }, daylight * 0.55);
    const yemoBot: RgbColor = lerpColor({ r: 20, g: 33, b: 46 }, { r: 44, g: 64, b: 78 }, daylight * 0.5 + twilight * 0.25);

    // 天气对天色的润色（雨雾偏青灰，寒雪偏银白）
    let finalTop = lerpColor(qTop, yemoTop, mix);
    let finalBot = lerpColor(qBot, yemoBot, mix);

    if (this.state.weather === 'rain') {
      const rainTint = lerpColor({ r: 158, g: 171, b: 168 }, { r: 14, g: 24, b: 33 }, mix);
      finalTop = lerpColor(finalTop, rainTint, 0.34);
      finalBot = lerpColor(finalBot, rainTint, 0.28);
    } else if (this.state.weather === 'snow') {
      const snowTint = lerpColor({ r: 228, g: 231, b: 227 }, { r: 30, g: 43, b: 56 }, mix);
      finalTop = lerpColor(finalTop, snowTint, 0.32);
      finalBot = lerpColor(finalBot, snowTint, 0.36);
    }

    const grad = ctx.createLinearGradient(0, 0, 0, waterLine);
    grad.addColorStop(0, rgbToCss(finalTop));
    grad.addColorStop(0.66, rgbToCss(lerpColor(finalTop, finalBot, 0.62)));
    grad.addColorStop(1, rgbToCss(finalBot));

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, waterLine + 4);
  }

  private renderCelestial(
    ctx: CanvasRenderingContext2D,
    w: number,
    waterLine: number,
    mix: number,
    daylight: number,
    twilight: number,
    sunAngle: number,
    now: number
  ): void {
    // 寒江夜墨或深夜晴朗时的疏朗星河
    const starAlpha = clamp(
      mix * 0.72 + (1 - daylight) * 0.65 - (this.state.weather === 'rain' ? 0.5 : 0),
      0,
      0.85
    );
    if (starAlpha > 0.04) {
      ctx.save();
      for (const s of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(now * 0.0018 + s.twinkle);
        ctx.fillStyle = `rgba(225, 236, 245, ${(starAlpha * tw * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * waterLine, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const weatherVis =
      this.state.weather === 'rain' ? 0.28 : this.state.weather === 'mist' ? 0.58 : 0.94;

    const sunColor = lerpColor({ r: 248, g: 218, b: 148 }, { r: 222, g: 112, b: 74 }, twilight);
    const moonColorDayNight: RgbColor = { r: 226, g: 237, b: 246 };
    const moonColorSilk: RgbColor = { r: 244, g: 241, b: 230 };

    /**
     * 辅助绘制单个天体（支持 morph ∈ [0, 1] 在完全相同坐标原地由暖日丝滑蜕变为冷月）
     */
    const drawOrb = (x: number, y: number, vis: number, moonMorph: number) => {
      if (vis <= 0.01) return;
      const radius = lerp(31, 26, moonMorph);
      const targetMoonRgb = lerpColor(moonColorSilk, moonColorDayNight, mix);
      const coreRgb = lerpColor(sunColor, targetMoonRgb, moonMorph);

      // 外层漫射光晕（暖金日晕 ↔ 冷银月华原地平滑演变，纯柔和径向晕染无硬边圆线）
      const outerR = radius * lerp(4.6, 4.4, moonMorph);
      const halo = ctx.createRadialGradient(x, y, radius * 0.2, x, y, outerR);
      halo.addColorStop(0, rgbToCss(coreRgb, lerp(0.36, 0.34, moonMorph) * vis));
      halo.addColorStop(0.28, rgbToCss(coreRgb, lerp(0.18, 0.16, moonMorph) * vis));
      halo.addColorStop(0.6, rgbToCss(coreRgb, lerp(0.06, 0.05, moonMorph) * vis));
      halo.addColorStop(1, rgbToCss(coreRgb, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // 实体日/月轮（边缘极柔羽化，呈现宣纸浸润质感而非矢量硬圆）
      const discR = radius * 1.04;
      const discGrad = ctx.createRadialGradient(
        x - radius * 0.2,
        y - radius * 0.2,
        radius * 0.08,
        x,
        y,
        discR
      );
      discGrad.addColorStop(0, rgbToCss(lerpColor(coreRgb, { r: 255, g: 253, b: 246 }, 0.38), 0.96 * vis));
      discGrad.addColorStop(0.84, rgbToCss(coreRgb, 0.9 * vis));
      discGrad.addColorStop(0.96, rgbToCss(coreRgb, 0.45 * vis));
      discGrad.addColorStop(1, rgbToCss(coreRgb, 0));
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(x, y, discR, 0, Math.PI * 2);
      ctx.fill();

      // 化月态在月面原地浮现极淡雅柔边桂影
      if (moonMorph > 0.15) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.92, 0, Math.PI * 2);
        ctx.clip();
        const shadowSpots: Array<[number, number, number]> = [
          [x + radius * 0.24, y - radius * 0.12, radius * 0.46],
          [x - radius * 0.22, y + radius * 0.24, radius * 0.38],
        ];
        for (const [sx, sy, sr] of shadowSpots) {
          const sg = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
          sg.addColorStop(0, `rgba(128, 152, 174, ${(0.16 * moonMorph * vis).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(128, 152, 174, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    // 1. 昼轨天体（6:00 东升 → 12:00 中天 → 18:00 西落）：
    //    在「绢本青绿」为旭日，切换至「寒江夜墨」时在完全相同的当前位置原地丝滑化作寒月！
    const dayOrb = this.sampleCelestialArc(sunAngle, w, waterLine);
    drawOrb(dayOrb.x, dayOrb.y, dayOrb.visibility * weatherVis, mix);

    // 2. 夜轨皓月（18:00 东升 → 0:00 中天 → 6:00 西落，与日轨严格相差 π 弧度实现日落月升）：
    //    无论明暗模式，夜间均稳沿夜轨自然流转，绝不跳位
    const nightOrb = this.sampleCelestialArc(sunAngle - Math.PI, w, waterLine);
    drawOrb(nightOrb.x, nightOrb.y, nightOrb.visibility * weatherVis, 1);
  }

  private renderBirds(ctx: CanvasRenderingContext2D, mix: number, daylight: number): void {
    const birdRgb = lerpColor({ r: 38, g: 54, b: 52 }, { r: 205, g: 222, b: 232 }, mix);
    const birdAlpha = lerp(0.25 + daylight * 0.32, 0.55, mix);
    const birdColor = rgbToCss(birdRgb, birdAlpha);
    ctx.save();
    ctx.strokeStyle = birdColor;
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';

    for (const b of this.birds) {
      const y = b.yRatio * this.height + Math.sin(b.wingPhase * 0.5) * 4;
      const wing = Math.sin(b.wingPhase) * 5.2 * b.scale;
      const span = 8.5 * b.scale;
      ctx.beginPath();
      ctx.moveTo(b.x - span, y - wing);
      ctx.quadraticCurveTo(b.x - span * 0.35, y - Math.abs(wing) * 0.7 - 2, b.x, y);
      ctx.quadraticCurveTo(b.x + span * 0.35, y - Math.abs(wing) * 0.7 - 2, b.x + span, y - wing);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderPeakLayer(
    ctx: CanvasRenderingContext2D,
    cfg: PeakLayerConfig,
    w: number,
    h: number,
    mix: number,
    daylight: number,
    twilight: number,
    now: number
  ): number[] {
    const step = 6;
    const cols = Math.ceil(w / step) + 2;
    const profile: number[] = new Array(cols);
    const basePixelY = h * cfg.baseY;
    const ampPx = h * cfg.amp;

    // 采样山脊分形曲线
    for (let i = 0; i < cols; i++) {
      const x = i * step;
      const worldX = (x + this.scrollOffset * cfg.parallax) * cfg.freq;
      const ridge = this.noise.ridgedFbm(worldX, cfg.seedOffset, 4);
      const broad = (this.noise.fbm(worldX * 0.42, cfg.seedOffset + 9.1, 3) + 0.5);
      // 叠加疏密节奏，避免单调锯齿，呈现主峰耸立与缓谷相间的宋画章法
      const shape = Math.pow(clamp(ridge * 0.76 + broad * 0.36, 0, 1.15), 1.24);
      profile[i] = basePixelY - shape * ampPx;
    }

    // 计算当前光影与双境融合后的三段青绿/夜墨设色
    const duskWarm: RgbColor = { r: 196, g: 134, b: 84 };
    const nightShade = 0.42 + daylight * 0.58;

    const shadeDay = (c: RgbColor): RgbColor => ({
      r: Math.round(c.r * nightShade),
      g: Math.round(c.g * nightShade),
      b: Math.round(c.b * (0.52 + daylight * 0.48)),
    });

    let topC = lerpColor(shadeDay(cfg.dayTop), cfg.nightTop, mix);
    let midC = lerpColor(shadeDay(cfg.dayMid), cfg.nightMid, mix);
    let baseC = lerpColor(shadeDay(cfg.dayBase), cfg.nightBase, mix);

    // 朝霞夕照为峰脊抹上一丝泥金暖意
    if (twilight > 0.05 && mix < 0.7) {
      topC = lerpColor(topC, duskWarm, twilight * 0.24 * (1 - mix));
      baseC = lerpColor(baseC, duskWarm, twilight * 0.2 * (1 - mix));
    }

    // 寒雪天气为峰顶叠染霜雪银白
    if (this.state.weather === 'snow') {
      const snowCap = lerpColor({ r: 243, g: 245, b: 242 }, { r: 178, g: 196, b: 210 }, mix);
      topC = lerpColor(topC, snowCap, 0.52);
    }

    // 绘制山体闭合路径
    const minPeakY = Math.min(...profile);
    const grad = ctx.createLinearGradient(0, minPeakY, 0, basePixelY + 26);
    grad.addColorStop(0, rgbToCss(topC));
    grad.addColorStop(0.52, rgbToCss(midC));
    grad.addColorStop(1, rgbToCss(baseC));

    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    for (let i = 0; i < cols; i++) {
      ctx.lineTo(i * step, profile[i]);
    }
    ctx.lineTo(w + step, h * 0.72);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // 勾勒北宋青绿山水特有的墨线轮廓与金晖脊线
    ctx.beginPath();
    for (let i = 0; i < cols; i++) {
      const x = i * step;
      if (i === 0) ctx.moveTo(x, profile[i]);
      else ctx.lineTo(x, profile[i]);
    }
    const outlineColor = rgbToCss(
      lerpColor({ r: 22, g: 46, b: 48 }, { r: 180, g: 206, b: 224 }, mix),
      lerp(cfg.outlineAlpha, cfg.outlineAlpha * 0.45, mix)
    );
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = cfg.depth > 0.7 ? 1.5 : 1.05;
    ctx.stroke();

    // 中近景山峰叠加披麻皴纹理笔触，避免平滑矢量感，增添丹青手绘韵味
    if (cfg.drawCunfa) {
      ctx.save();
      ctx.strokeStyle = rgbToCss(
        lerpColor({ r: 20, g: 48, b: 45 }, { r: 162, g: 188, b: 204 }, mix),
        lerp(0.11, 0.09, mix)
      );
      ctx.lineWidth = 1;
      for (let i = 3; i < cols - 3; i += 6) {
        const px = i * step;
        const py = profile[i];
        const slope = profile[i + 2] - profile[i - 2];
        const strokeLen = 16 + ((i * 19) % 28) * cfg.depth;
        ctx.beginPath();
        ctx.moveTo(px, py + 5);
        ctx.quadraticCurveTo(
          px + slope * 0.45,
          py + strokeLen * 0.55,
          px + slope * 0.85,
          py + strokeLen
        );
        ctx.stroke();
      }

      // 近景峰脊点缀宋画淡墨点苔苍松剪影（随长卷位置稳定附着山骨）
      if (cfg.depth > 0.7) {
        const treeRgb = lerpColor({ r: 18, g: 52, b: 46 }, { r: 16, g: 28, b: 38 }, mix);
        ctx.fillStyle = rgbToCss(treeRgb, lerp(0.58, 0.72, mix));
        for (let i = 8; i < cols - 8; i += 14) {
          const px = i * step;
          const py = profile[i];
          const slope = Math.abs(profile[i + 2] - profile[i - 2]);
          if (slope > 7 || py > basePixelY - 22) continue;
          const treeH = 7 + ((i * 13) % 7);
          ctx.beginPath();
          ctx.moveTo(px, py - treeH);
          ctx.lineTo(px - 3.6, py + 1);
          ctx.lineTo(px + 3.6, py + 1);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 中近景陡峭山谷间垂落银练飞瀑（动态流丝 + 瀑底氤氲水雾）
      if (cfg.depth > 0.65 && cfg.depth < 0.85) {
        const waterRgb = lerpColor({ r: 242, g: 246, b: 242 }, { r: 176, g: 204, b: 222 }, mix);
        for (let i = 18; i < cols - 18; i += 52) {
          // 寻局部高崖落差处挂瀑
          const py = profile[i];
          const dropH = Math.max(0, h * 0.69 - py - 14);
          if (dropH < 46) continue;
          const wx = i * step;
          const wy = py + 12;
          const fallGrad = ctx.createLinearGradient(wx, wy, wx, wy + dropH);
          fallGrad.addColorStop(0, rgbToCss(waterRgb, 0.08));
          fallGrad.addColorStop(0.25, rgbToCss(waterRgb, 0.42));
          fallGrad.addColorStop(0.85, rgbToCss(waterRgb, 0.28));
          fallGrad.addColorStop(1, rgbToCss(waterRgb, 0));

          ctx.strokeStyle = fallGrad;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + Math.sin(now * 0.004 + i) * 2.2, wy + dropH * 0.5, wx + 1.5, wy + dropH);
          ctx.stroke();

          // 动态下坠飞沫高光点
          const dropY = wy + ((now * 0.055 + i * 31) % dropH);
          ctx.fillStyle = rgbToCss(waterRgb, 0.58);
          ctx.beginPath();
          ctx.arc(wx + 0.5, dropY, 1.3, 0, Math.PI * 2);
          ctx.fill();

          // 瀑底微雾
          const spray = ctx.createRadialGradient(wx + 1, wy + dropH, 2, wx + 1, wy + dropH, 20);
          spray.addColorStop(0, rgbToCss(waterRgb, 0.24));
          spray.addColorStop(1, rgbToCss(waterRgb, 0));
          ctx.fillStyle = spray;
          ctx.beginPath();
          ctx.arc(wx + 1, wy + dropH, 20, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    return profile;
  }

  private renderMistLayer(
    ctx: CanvasRenderingContext2D,
    layerIndex: number,
    mix: number,
    daylight: number
  ): void {
    const weatherBoost =
      this.state.weather === 'mist'
        ? 1.95
        : this.state.weather === 'rain'
          ? 1.35
          : this.state.weather === 'snow'
            ? 1.15
            : 0.92;

    const mistRgb = lerpColor(
      lerpColor({ r: 196, g: 204, b: 196 }, { r: 247, g: 241, b: 224 }, daylight),
      { r: 54, g: 76, b: 96 },
      mix
    );

    ctx.save();
    for (const puff of this.mistPuffs) {
      if (puff.layer !== layerIndex) continue;
      const cx = puff.x + puff.offsetX;
      const cy = puff.yRatio * this.height + puff.offsetY;
      const rx = puff.radius * 1.95;
      const ry = puff.radius * 0.52;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      const alpha = clamp(puff.alpha * weatherBoost * lerp(1, 0.68, mix), 0.04, 0.58);
      grad.addColorStop(0, rgbToCss(mistRgb, alpha));
      grad.addColorStop(0.55, rgbToCss(mistRgb, alpha * 0.45));
      grad.addColorStop(1, rgbToCss(mistRgb, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private renderRiver(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    waterLine: number,
    mix: number,
    daylight: number,
    twilight: number,
    sunAngle: number,
    peakProfiles: number[][],
    now: number
  ): void {
    const riverH = h - waterLine;

    // 江水基色渐变
    const dayWaterTop = lerpColor(
      { r: 88, g: 112, b: 112 },
      lerpColor({ r: 214, g: 215, b: 196 }, { r: 226, g: 175, b: 132 }, twilight * 0.45),
      daylight
    );
    const dayWaterBot = lerpColor({ r: 44, g: 68, b: 74 }, { r: 122, g: 156, b: 146 }, daylight);

    const nightWaterTop: RgbColor = { r: 18, g: 31, b: 44 };
    const nightWaterBot: RgbColor = { r: 8, g: 15, b: 23 };

    const waterGrad = ctx.createLinearGradient(0, waterLine, 0, h);
    waterGrad.addColorStop(0, rgbToCss(lerpColor(dayWaterTop, nightWaterTop, mix)));
    waterGrad.addColorStop(1, rgbToCss(lerpColor(dayWaterBot, nightWaterBot, mix)));

    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterLine, w, riverH);

    // 柔和水墨倒影（取近景两层山峦轮廓做波动镜像）
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, waterLine, w, riverH);
    ctx.clip();

    const step = 6;
    const reflectTargets = [peakProfiles[3], peakProfiles[4]].filter(Boolean);
    for (let rIdx = 0; rIdx < reflectTargets.length; rIdx++) {
      const profile = reflectTargets[rIdx];
      ctx.beginPath();
      ctx.moveTo(0, waterLine);
      for (let i = 0; i < profile.length; i++) {
        const x = i * step;
        const heightAbove = Math.max(0, waterLine - profile[i]);
        const wave = Math.sin(now * 0.002 + i * 0.28 + rIdx) * 3.2;
        ctx.lineTo(x + wave, waterLine + heightAbove * 0.56);
      }
      ctx.lineTo(w + step, waterLine);
      ctx.closePath();

      ctx.fillStyle = rgbToCss(
        lerpColor({ r: 28, g: 76, b: 74 }, { r: 8, g: 16, b: 24 }, mix),
        lerp(0.14 + rIdx * 0.08, 0.28 + rIdx * 0.14, mix)
      );
      ctx.fill();
    }

    // 昼夜天体水中倒影辉光（纯椭圆径向柔光 + 两端淡隐摇曳碎波，彻底杜绝矩形色块边界）
    const weatherRefVis =
      this.state.weather === 'rain' ? 0.12 : this.state.weather === 'mist' ? 0.48 : 1;
    const sunRef = lerpColor({ r: 248, g: 214, b: 142 }, { r: 230, g: 126, b: 82 }, twilight);
    const moonRef: RgbColor = { r: 204, g: 226, b: 244 };

    const drawOrbWaterReflection = (
      orb: { x: number; y: number; visibility: number },
      moonMorph: number
    ) => {
      const vis = orb.visibility * weatherRefVis;
      if (vis <= 0.02) return;
      const refRgb = lerpColor(sunRef, moonRef, moonMorph);

      // 1. 360° 椭圆径向水光晕（四周平滑衰减至 0，无任何矩形硬边）
      const rx = 115;
      const ry = Math.max(48, riverH * 0.62);
      const cy = waterLine + ry * 0.26;
      ctx.save();
      ctx.translate(orb.x, cy);
      ctx.scale(1, ry / rx);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
      glow.addColorStop(0, rgbToCss(refRgb, 0.22 * vis));
      glow.addColorStop(0.42, rgbToCss(refRgb, 0.09 * vis));
      glow.addColorStop(1, rgbToCss(refRgb, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. 随江波轻曳的碎金/碎银短波丝（每条左右两端横向渐隐至透明）
      const rows = 11;
      for (let i = 0; i < rows; i++) {
        const ratio = i / (rows - 1);
        const ryPos = waterLine + 10 + ratio * (riverH * 0.72);
        const halfW = (34 - ratio * 18) + Math.sin(now * 0.0022 + i * 1.4) * 8;
        const drift = Math.sin(now * 0.0017 + i * 1.05) * (5 + ratio * 7);
        const lx = orb.x + drift - halfW;
        const rxEnd = orb.x + drift + halfW;
        const alpha = (1 - ratio * 0.72) * 0.34 * vis;

        const segGrad = ctx.createLinearGradient(lx, ryPos, rxEnd, ryPos);
        segGrad.addColorStop(0, rgbToCss(refRgb, 0));
        segGrad.addColorStop(0.5, rgbToCss(refRgb, alpha));
        segGrad.addColorStop(1, rgbToCss(refRgb, 0));

        ctx.strokeStyle = segGrad;
        ctx.lineWidth = lerp(1.7, 1.0, ratio);
        ctx.beginPath();
        ctx.moveTo(lx, ryPos);
        ctx.lineTo(rxEnd, ryPos);
        ctx.stroke();
      }
    };

    const dayOrb = this.sampleCelestialArc(sunAngle, w, waterLine);
    const nightOrb = this.sampleCelestialArc(sunAngle - Math.PI, w, waterLine);
    drawOrbWaterReflection(dayOrb, mix);
    drawOrbWaterReflection(nightOrb, 1);

    const dayShim = twilight > 0.25 ? { r: 246, g: 204, b: 140 } : { r: 255, g: 250, b: 235 };
    const shimmerColor = rgbToCss(
      lerpColor(dayShim, { r: 188, g: 214, b: 232 }, mix),
      lerp(0.22, 0.12, mix)
    );
    ctx.strokeStyle = shimmerColor;
    ctx.lineWidth = 1;
    for (let row = 0; row < 16; row++) {
      const ry = waterLine + 10 + (row / 16) * (riverH - 18);
      const len = 34 + (row % 5) * 26;
      const offset = ((now * (0.018 + row * 0.0014) + row * 197) % (w + len)) - len;
      ctx.beginPath();
      ctx.moveTo(offset, ry);
      ctx.lineTo(offset + len, ry);
      ctx.stroke();
    }

    // 江心一叶孤舟与渔火
    this.renderBoat(ctx, w * this.boatX, waterLine + riverH * 0.34, mix, now);

    // 鼠标互动与落雨激起的同心水墨涟漪
    for (const r of this.ripples) {
      const stroke = rgbToCss(
        lerpColor({ r: 30, g: 82, b: 84 }, { r: 196, g: 222, b: 238 }, mix),
        r.alpha * lerp(0.85, 1, mix)
      );
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.27, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (r.radius > 14) {
        ctx.strokeStyle = rgbToCss(
          lerpColor({ r: 248, g: 240, b: 222 }, { r: 196, g: 222, b: 238 }, mix),
          r.alpha * lerp(0.55, 0.45, mix)
        );
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius * 0.62, r.radius * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderBoat(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    mix: number,
    now: number
  ): void {
    const bob = Math.sin(now * 0.0022) * 1.8;
    ctx.save();
    ctx.translate(x, y + bob);

    const hullColor = rgbToCss(lerpColor({ r: 44, g: 37, b: 29 }, { r: 11, g: 18, b: 25 }, mix));
    // 舟身剪影
    ctx.fillStyle = hullColor;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(0, 7, 28, -1);
    ctx.lineTo(22, 5);
    ctx.quadraticCurveTo(0, 10, -20, 5);
    ctx.closePath();
    ctx.fill();

    // 乌篷与舟翁斗笠
    ctx.beginPath();
    ctx.arc(-3, -1, 9, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -11);
    ctx.lineTo(5, -6);
    ctx.lineTo(17, -6);
    ctx.closePath();
    ctx.fill();

    // 夜墨或薄暮时舟首一点温暖渔火
    const lanternAlpha = clamp(mix * 0.95 + (1 - this.getLightingFactors().daylight) * 0.7, 0.12, 1);
    const glow = ctx.createRadialGradient(-18, -4, 1, -18, -4, 24);
    glow.addColorStop(0, `rgba(255, 208, 118, ${(0.85 * lanternAlpha).toFixed(2)})`);
    glow.addColorStop(0.45, `rgba(235, 134, 62, ${(0.32 * lanternAlpha).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(235, 134, 62, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-18, -4, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 232, 168, ${lanternAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-18, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private renderPrecipitation(ctx: CanvasRenderingContext2D, mix: number): void {
    ctx.save();
    if (this.state.weather === 'rain') {
      ctx.strokeStyle = rgbToCss(
        lerpColor({ r: 54, g: 86, b: 86 }, { r: 186, g: 210, b: 228 }, mix),
        lerp(0.24, 0.28, mix)
      );
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of this.precip) {
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.size * 0.26, p.y + p.size);
      }
      ctx.stroke();
    } else if (this.state.weather === 'snow') {
      const snowRgb = lerpColor({ r: 255, g: 253, b: 247 }, { r: 226, g: 238, b: 248 }, mix);
      for (const p of this.precip) {
        ctx.fillStyle = rgbToCss(snowRgb, p.alpha * lerp(0.92, 1, mix));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/** 将 0~24 小时映射为传统十二时辰雅称与光景描述 */
export function formatShichen(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 23 || h < 1) return '子时 · 寒江夜静';
  if (h < 3) return '丑时 · 霜月微沉';
  if (h < 5) return '寅时 · 晓色将开';
  if (h < 7) return '卯时 · 曦光破霭';
  if (h < 9) return '辰时 · 朝暾初照';
  if (h < 11) return '巳时 · 青岚渐明';
  if (h < 13) return '午时 · 晴峰朗照';
  if (h < 15) return '未时 · 绿岫生烟';
  if (h < 17) return '申时 · 斜阳染翠';
  if (h < 19) return '酉时 · 暮霞归舟';
  if (h < 21) return '戌时 · 苍山入暮';
  return '亥时 · 墨云涵月';
}

export function formatWeatherName(weather: WeatherType): string {
  const map: Record<WeatherType, string> = {
    clear: '晴岚',
    mist: '烟雾',
    rain: '潇雨',
    snow: '寒雪',
  };
  return map[weather];
}
