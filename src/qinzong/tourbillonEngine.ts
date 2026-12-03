/**
 * 高定镂空机械机芯与飞行陀飞轮精确啮合引擎
 * 包含：阿基米德发条盒、严格节圆啮合传动轮系、15齿瑞士杠杆擒纵机构、游丝摆轮、
 * 手动上链动储推演、表冠调时、0.1×慢放以及「黑曜镂空 / 制表蓝图」同步淡化
 */

import { observeElementVisibility } from '../core/experience';
import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, hexToRgb, lerp, lerpColor, RgbColor, rgbToCss } from '../core/theme';

/** 连续混合两个十六进制颜色，彻底消除 0.5 处的硬切跳色 */
export function mixHexColor(hexA: string, hexB: string, t: number, alpha = 1): string {
  return rgbToCss(lerpColor(hexToRgb(hexA), hexToRgb(hexB), t), alpha);
}

export interface CaliberTelemetry {
  powerHours: number;
  vph: number;
  timeScale: number;
  clockText: string;
}

/** 绘制精密渐开线近似机械齿轮（带轮辐、倒角与中心红宝石轴承） */
export function drawMechanicalGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pitchR: number,
  teeth: number,
  angle: number,
  options: {
    metalColor: string;
    rimColor: string;
    blueprintMix: number;
    spokes?: number;
    jewel?: boolean;
    label?: string;
  }
): void {
  const { metalColor, rimColor, blueprintMix, spokes = 5, jewel = true, label } = options;
  const module = (pitchR * 2) / teeth;
  const addendum = module * 0.85;
  const dedendum = module * 1.05;
  const rOut = pitchR + addendum;
  const rRoot = Math.max(8, pitchR - dedendum);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // 齿廓闭合路径
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const p1 = a0 + step * 0.16;
    const p2 = a0 + step * 0.34;
    const p3 = a0 + step * 0.56;
    const p4 = a0 + step * 0.74;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    ctx.lineTo(Math.cos(p1) * rRoot, Math.sin(p1) * rRoot);
    ctx.lineTo(Math.cos(p2) * rOut, Math.sin(p2) * rOut);
    ctx.lineTo(Math.cos(p3) * rOut, Math.sin(p3) * rOut);
    ctx.lineTo(Math.cos(p4) * rRoot, Math.sin(p4) * rRoot);
  }
  ctx.closePath();

  if (blueprintMix < 0.96) {
    ctx.fillStyle = metalColor;
    ctx.globalAlpha = 1 - blueprintMix * 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = mixHexColor(rimColor, '#88d2ff', blueprintMix);
  ctx.lineWidth = lerp(1.2, 1.45, blueprintMix);
  ctx.stroke();

  // 镂空内环与纤细轮辐
  const innerRim = rRoot * 0.78;
  const hubR = Math.max(7, rRoot * 0.24);
  if (innerRim > hubR + 6) {
    ctx.beginPath();
    ctx.arc(0, 0, innerRim, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = Math.max(2, pitchR * 0.055);
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
      ctx.lineTo(Math.cos(a) * innerRim, Math.sin(a) * innerRim);
      ctx.stroke();
    }
  }

  // 中心轮毂与鸽血红宝石轴承
  ctx.beginPath();
  ctx.arc(0, 0, hubR, 0, Math.PI * 2);
  ctx.fillStyle = mixHexColor('#232630', '#0c243e', blueprintMix, lerp(1, 0.9, blueprintMix));
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (jewel) {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3.5, hubR * 0.45), 0, Math.PI * 2);
    ctx.fillStyle = mixHexColor('#c92a49', '#ff708c', blueprintMix);
    ctx.fill();
  }

  // 制表蓝图模式叠加节圆虚线与中心十字基准线
  if (blueprintMix > 0.15) {
    ctx.save();
    ctx.rotate(-angle);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgba(116, 201, 255, ${(blueprintMix * 0.62).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, pitchR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-hubR - 10, 0);
    ctx.lineTo(hubR + 10, 0);
    ctx.moveTo(0, -hubR - 10);
    ctx.lineTo(0, hubR + 10);
    ctx.stroke();
    if (label) {
      ctx.fillStyle = `rgba(202, 234, 255, ${(blueprintMix * 0.92).toFixed(2)})`;
      ctx.font = '11px "Noto Serif SC", monospace';
      ctx.fillText(label, pitchR * 0.4, -pitchR * 0.72);
    }
    ctx.restore();
  }

  ctx.restore();
}

export class TourbillonCaliberEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 720;

  private blueprintMix = 0; // 0 = 黑曜镂空, 1 = 制表蓝图
  private timeScale = 1.0; // 1.0 / 0.25 / 0.1
  private vph = 28800; // 每小时振次
  private powerHours = 64.0; // 0 ~ 72 小时
  private crownOffsetMin = 0; // 表冠调时偏移（分钟）

  private simTime = 0; // 经倍率缩放的机械累计秒数
  private escapementAngle = 0;
  private lastTickIndex = -1;
  private isVisible = true;
  // 随鼠标倾斜实时驱动金属镜面扫掠高光
  private pointerNorm = { x: 0.5, y: 0.35 };
  private onEscapementBeat?: () => void;
  private onTelemetry?: (t: CaliberTelemetry) => void;

  constructor(
    canvas: HTMLCanvasElement,
    onEscapementBeat?: () => void,
    onTelemetry?: (t: CaliberTelemetry) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化陀飞轮机芯画布');
    this.ctx = ctx;
    this.onEscapementBeat = onEscapementBeat;
    this.onTelemetry = onTelemetry;

    this.resize();
    const onResize = () => this.resize();
    const onPointerMove = (e: PointerEvent) => {
      this.pointerNorm.x = clamp(e.clientX / Math.max(1, window.innerWidth), 0, 1);
      this.pointerNorm.y = clamp(e.clientY / Math.max(1, window.innerHeight), 0, 1);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
    });
    registerScopeCleanup(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    });
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public setBlueprintMix(mix: number): void {
    this.blueprintMix = clamp(mix, 0, 1);
  }

  public setTimeScale(scale: number): void {
    this.timeScale = scale;
  }

  public setVph(vph: number): void {
    this.vph = vph;
  }

  public setCrownOffsetMinutes(mins: number): void {
    this.crownOffsetMin = mins;
  }

  public windMainspring(hours = 12): number {
    this.powerHours = clamp(this.powerHours + hours, 0, 72);
    return this.powerHours;
  }

  public getTelemetry(): CaliberTelemetry {
    const now = new Date(Date.now() + this.crownOffsetMin * 60000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      powerHours: this.powerHours,
      vph: this.vph,
      timeScale: this.timeScale,
      clockText: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
    };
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
        this.update(dt);
        this.render();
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
    this.height = Math.max(500, rect.height);
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private update(dt: number): void {
    if (this.powerHours > 0.01) {
      this.simTime += dt * this.timeScale;
      // 走时缓慢消耗发条动储
      this.powerHours = Math.max(0, this.powerHours - dt * this.timeScale * 0.015);
    }

    // 擒纵轮按真实摆频步进（每半周期一次咔嗒释放）
    const beatsPerSec = this.vph / 3600;
    const totalBeats = this.simTime * beatsPerSec;
    const curTick = Math.floor(totalBeats);
    const frac = totalBeats - curTick;

    if (curTick !== this.lastTickIndex) {
      this.lastTickIndex = curTick;
      if (this.powerHours > 0.01) {
        this.onEscapementBeat?.();
      }
    }

    // 擒纵轮呈真实「锁止停顿 + 瞬时释放跃进」运动学曲线，在 0.1× 慢放时尤为清晰！
    const stepRad = (Math.PI * 2) / 15;
    const impulseCurve = frac < 0.28 ? Math.sin((frac / 0.28) * (Math.PI / 2)) : 1;
    this.escapementAngle = (curTick + impulseCurve) * (stepRad * 0.5);

    this.onTelemetry?.(this.getTelemetry());
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const mix = this.blueprintMix;

    // 1. 黑曜磨砂 ↔ 日内瓦制表蓝图背景
    const bgObs: RgbColor = { r: 10, g: 11, b: 15 };
    const bgBp: RgbColor = { r: 9, g: 29, b: 51 };
    ctx.fillStyle = rgbToCss(lerpColor(bgObs, bgBp, mix));
    ctx.fillRect(0, 0, w, h);

    // 制表蓝图精密工程坐标网格
    if (mix > 0.04) {
      ctx.save();
      ctx.strokeStyle = `rgba(116, 201, 255, ${(0.1 * mix).toFixed(3)})`;
      ctx.lineWidth = 1;
      const g = 36;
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
      ctx.restore();
    }

    const cx = w > 980 ? w * 0.62 : w * 0.5;
    const cy = h * 0.49;
    const caseR = Math.min(w * 0.34, h * 0.38);

    // 2. 高定镂空表壳与刻度圈
    this.renderWatchCase(ctx, cx, cy, caseR, mix);

    // 3. 严格按模数精确节圆啮合的四级传动轮系
    const mod = caseR / 62; // 统一模数保证严丝合缝啮合
    // 发条盒大钢轮（左上）：Z = 36
    const rBarrel = (36 * mod) / 2;
    const barrelX = cx - caseR * 0.34;
    const barrelY = cy - caseR * 0.22;

    // 中心轮（正中）：Z = 28，按精确中心距定位
    const rCenter = (28 * mod) / 2;
    const angleBC = Math.atan2(cy - barrelY, cx - barrelX);
    const centerX = barrelX + Math.cos(angleBC) * (rBarrel + rCenter);
    const centerY = barrelY + Math.sin(angleBC) * (rBarrel + rCenter);

    // 过轮（右上）：Z = 20
    const rThird = (20 * mod) / 2;
    const angleCT = -0.45;
    const thirdX = centerX + Math.cos(angleCT) * (rCenter + rThird);
    const thirdY = centerY + Math.sin(angleCT) * (rCenter + rThird);

    // 秒轮（右下）：Z = 16
    const rFourth = (16 * mod) / 2;
    const angleTF = 1.28;
    const fourthX = thirdX + Math.cos(angleTF) * (rThird + rFourth);
    const fourthY = thirdY + Math.sin(angleTF) * (rThird + rFourth);

    // 严格反方向齿数比角速度
    const aBarrel = this.simTime * 0.14;
    const aCenter = -aBarrel * (36 / 28) + 0.12;
    const aThird = -aCenter * (28 / 20) + 0.08;
    const aFourth = -aThird * (20 / 16) + 0.16;

    // 先绘制底层日内瓦镂空夹板桥
    this.renderBridges(ctx, cx, cy, caseR, barrelX, barrelY, centerX, centerY, mix);

    // 绘发条盒内阿基米德发条（随动储收紧/舒展）
    this.renderMainspring(ctx, barrelX, barrelY, rBarrel * 0.72, mix);

    drawMechanicalGear(ctx, barrelX, barrelY, rBarrel, 36, aBarrel, {
      metalColor: 'rgba(182, 144, 84, 0.34)',
      rimColor: '#d7b068',
      blueprintMix: mix,
      spokes: 6,
      label: '发条盒 Z=36',
    });

    drawMechanicalGear(ctx, centerX, centerY, rCenter, 28, aCenter, {
      metalColor: 'rgba(205, 166, 98, 0.42)',
      rimColor: '#e5c484',
      blueprintMix: mix,
      spokes: 5,
      label: '中心轮 Z=28',
    });

    drawMechanicalGear(ctx, thirdX, thirdY, rThird, 20, aThird, {
      metalColor: 'rgba(176, 186, 198, 0.36)',
      rimColor: '#c4d0dc',
      blueprintMix: mix,
      spokes: 4,
      label: '过轮 Z=20',
    });

    drawMechanicalGear(ctx, fourthX, fourthY, rFourth, 16, aFourth, {
      metalColor: 'rgba(218, 174, 96, 0.44)',
      rimColor: '#f0cf8c',
      blueprintMix: mix,
      spokes: 4,
      label: '秒轮 Z=16',
    });

    // 4. 6点位核心焦点：一分钟飞行陀飞轮 + 瑞士杠杆擒纵叉 + 游丝摆轮
    const tourbX = cx - caseR * 0.04;
    const tourbY = cy + caseR * 0.44;
    const tourbR = caseR * 0.36;
    this.renderTourbillonEscapement(ctx, tourbX, tourbY, tourbR, mix);

    // 5. 9点位 72小时动力储存扇形指示仪
    this.renderPowerReserveGauge(ctx, cx - caseR * 0.56, cy + caseR * 0.24, caseR * 0.2, mix);

    // 6. 中央镂空宝玑时分针（响应表冠调时）
    this.renderHands(ctx, cx, cy, caseR, mix);
  }

  private renderWatchCase(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    mix: number
  ): void {
    // 外圈表壳拉丝金属环（叠加随鼠标方位动态扫掠的各向异性镜面高光）
    const sheenAngle = (this.pointerNorm.x - 0.5) * 1.4 + (this.pointerNorm.y - 0.5) * 0.8;
    const gx1 = cx - Math.cos(sheenAngle) * r;
    const gy1 = cy - Math.sin(sheenAngle) * r;
    const gx2 = cx + Math.cos(sheenAngle) * r;
    const gy2 = cy + Math.sin(sheenAngle) * r;
    const ringGrad = ctx.createLinearGradient(gx1, gy1, gx2, gy2);
    ringGrad.addColorStop(0, mixHexColor('#e5c17d', '#58a8e2', mix));
    ringGrad.addColorStop(0.32, mixHexColor('#fff1ce', '#bce6ff', mix));
    ringGrad.addColorStop(0.55, mixHexColor('#785a2e', '#1b4772', mix));
    ringGrad.addColorStop(1, mixHexColor('#d5ab63', '#7ed0ff', mix));

    ctx.save();
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(8, r * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.03, 0, Math.PI * 2);
    ctx.stroke();

    // 内部黑色/深蓝机芯腔底 + 程序化日内瓦波纹（Côtes de Genève）平行金属光栅
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = mixHexColor('#0d0f15', '#06162a', mix, lerp(0.92, 0.85, mix));
    ctx.fill();
    ctx.clip();

    const stripeStep = Math.max(14, r * 0.09);
    const stripeShift = (this.pointerNorm.x - 0.5) * 12;
    for (let sx = cx - r; sx < cx + r; sx += stripeStep) {
      const sg = ctx.createLinearGradient(sx, cy - r, sx + stripeStep, cy - r);
      const waveCol = mixHexColor('#d8b068', '#74c9ff', mix, lerp(0.06, 0.075, mix));
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(0.45, waveCol);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx + stripeShift, cy - r, stripeStep, r * 2);
    }

    // 随光标柔光扫过的蓝宝石表镜微反光弧
    const glassGlow = ctx.createRadialGradient(
      cx + (this.pointerNorm.x - 0.5) * r * 0.8,
      cy + (this.pointerNorm.y - 0.5) * r * 0.8,
      r * 0.05,
      cx,
      cy,
      r * 1.05
    );
    glassGlow.addColorStop(0, mixHexColor('#fff3d4', '#bfe8ff', mix, 0.09));
    glassGlow.addColorStop(0.55, 'rgba(0,0,0,0)');
    glassGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glassGlow;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();

    // 60 分钟刻度与 12 枚立体罗马/棒状时标
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const r1 = r * (isHour ? 0.89 : 0.94);
      const r2 = r * 0.98;
      ctx.strokeStyle = isHour
        ? mixHexColor('#e7c686', '#94d8ff', mix, lerp(1, 0.92, mix))
        : mixHexColor('#d7ad68', '#94d8ff', mix, lerp(0.35, 0.4, mix));
      ctx.lineWidth = isHour ? 2.4 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    // 3点位立体表冠示意
    ctx.fillStyle = mixHexColor('#b78d4a', '#1d4c7a', mix);
    ctx.strokeStyle = mixHexColor('#f2d699', '#88d2ff', mix);
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx + r * 1.05, cy - 18, 16, 36);
    ctx.strokeRect(cx + r * 1.05, cy - 18, 16, 36);
    ctx.restore();
  }

  private renderBridges(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    caseR: number,
    bx: number,
    by: number,
    midX: number,
    midY: number,
    mix: number
  ): void {
    ctx.save();
    ctx.strokeStyle = mixHexColor('#828a98', '#74c9ff', mix, 0.45);
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 18, by - 22);
    ctx.quadraticCurveTo(cx, cy - caseR * 0.48, cx + caseR * 0.54, cy - 10);
    ctx.stroke();

    // 烤蓝钢固定螺丝
    const screws = [
      [bx - 18, by - 22],
      [cx + caseR * 0.54, cy - 10],
      [midX - caseR * 0.46, midY + caseR * 0.14],
    ];
    for (const [sx, sy] of screws) {
      ctx.fillStyle = mixHexColor('#2868c7', '#74c9ff', mix);
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b1018';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx - 3.5, sy - 2);
      ctx.lineTo(sx + 3.5, sy + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderMainspring(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    maxR: number,
    mix: number
  ): void {
    const tight = clamp(this.powerHours / 72, 0.15, 1);
    const turns = 3.2 + tight * 2.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = mixHexColor('#b0c6e0', '#74c9ff', mix, lerp(0.58, 0.72, mix));
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = t * Math.PI * 2 * turns;
      const r = 6 + t * maxR * (0.98 - tight * 0.18);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** 核心高亮模块：一分钟陀飞轮 + 15齿擒纵轮 + 瑞士杠杆擒纵叉 + 呼吸游丝摆轮 */
  private renderTourbillonEscapement(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    mix: number
  ): void {
    const beatsPerSec = this.vph / 3600;
    const swing = Math.sin(this.simTime * beatsPerSec * Math.PI);
    const cageAngle = (this.simTime / 60) * Math.PI * 2; // 每 60 秒自转一圈

    ctx.save();
    ctx.translate(cx, cy);

    // 陀飞轮镂空视窗金圈
    ctx.strokeStyle = mixHexColor('#e2be7a', '#74c9ff', mix);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
    ctx.stroke();

    // 1. 15齿斜尖擒纵轮
    const escX = r * 0.42;
    const escY = -r * 0.18;
    const escR = r * 0.36;
    ctx.save();
    ctx.translate(escX, escY);
    ctx.rotate(this.escapementAngle);
    ctx.strokeStyle = mixHexColor('#e8c47a', '#74c9ff', mix);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const escTeeth = 15;
    for (let i = 0; i < escTeeth; i++) {
      const a0 = (i / escTeeth) * Math.PI * 2;
      const aTip = a0 + 0.24;
      const aBack = a0 + 0.12;
      const rIn = escR * 0.68;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(aTip) * escR, Math.sin(aTip) * escR);
      ctx.lineTo(Math.cos(aBack) * rIn, Math.sin(aBack) * rIn);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, escR * 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. 瑞士杠杆擒纵叉
    const forkAngle = Math.tanh(swing * 5.2) * 0.26;
    ctx.save();
    ctx.translate(r * 0.08, -r * 0.12);
    ctx.rotate(forkAngle);
    ctx.strokeStyle = mixHexColor('#d5dce4', '#c6ecff', mix);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.18, 0);
    ctx.lineTo(r * 0.22, 0);
    ctx.moveTo(r * 0.18, 0);
    ctx.lineTo(r * 0.28, -r * 0.18);
    ctx.moveTo(r * 0.18, 0);
    ctx.lineTo(r * 0.28, r * 0.18);
    ctx.stroke();

    ctx.fillStyle = '#e03356';
    ctx.fillRect(r * 0.25, -r * 0.21, 7, 4);
    ctx.fillRect(r * 0.25, r * 0.16, 7, 4);
    ctx.restore();

    // 3. 呼吸伸缩游丝
    ctx.save();
    ctx.strokeStyle = mixHexColor('#53a2f2', '#74c9ff', mix);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    const hairTurns = 4.6;
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      const a = t * Math.PI * 2 * hairTurns + swing * 0.85 * t;
      const hr = 5 + t * r * (0.44 + swing * 0.055);
      if (i === 0) ctx.moveTo(Math.cos(a) * hr, Math.sin(a) * hr);
      else ctx.lineTo(Math.cos(a) * hr, Math.sin(a) * hr);
    }
    ctx.stroke();
    ctx.restore();

    // 4. 惯性摆轮
    ctx.save();
    ctx.rotate(swing * 2.15);
    ctx.strokeStyle = mixHexColor('#e6c27b', '#a2dcff', mix);
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, 0);
    ctx.lineTo(r * 0.84, 0);
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.fillStyle = mixHexColor('#f7dda4', '#ffffff', mix);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. 顶层一分钟三臂飞行陀飞轮框架
    ctx.save();
    ctx.rotate(cageAngle);
    ctx.strokeStyle = mixHexColor('#d8dee6', '#ffffff', mix);
    ctx.lineWidth = 2.6;
    for (let arm = 0; arm < 3; arm++) {
      const a = (arm / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
      ctx.stroke();
    }
    ctx.fillStyle = '#d92d4d';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private renderPowerReserveGauge(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    mix: number
  ): void {
    const ratio = clamp(this.powerHours / 72, 0, 1);
    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = mixHexColor('#d7ad68', '#74c9ff', mix, 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();

    const ptrA = lerp(Math.PI * 0.8, Math.PI * 2.2, ratio);
    ctx.strokeStyle = mixHexColor('#d93755', '#74c9ff', mix);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ptrA) * r * 0.84, Math.sin(ptrA) * r * 0.84);
    ctx.stroke();

    ctx.fillStyle = mixHexColor('#d9c49e', '#c6ecff', mix);
    ctx.font = '11px "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.fillText('动储 72H', 0, r * 0.65);
    ctx.restore();
  }

  private renderHands(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    mix: number
  ): void {
    const now = new Date(Date.now() + this.crownOffsetMin * 60000);
    const sec = now.getSeconds() + (this.simTime % 1);
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;

    const drawHand = (angle: number, len: number, width: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle - Math.PI / 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.16, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      ctx.restore();
    };

    const handCol = mixHexColor('#f2d394', '#e9f6ff', mix);
    drawHand((hr / 12) * Math.PI * 2, r * 0.5, 5.2, handCol);
    drawHand((min / 60) * Math.PI * 2, r * 0.78, 3.2, handCol);

    ctx.fillStyle = mixHexColor('#d93755', '#74c9ff', mix);
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
