/**
 * 幽溟万米 · 五层深海代表生物程序化形态学渲染模块
 * 严格遵循零贴图、零离屏大缓存、零每帧重型对象分配原则，以轻量化贝塞尔轮廓与脊柱行波算法呈现高拟真生物质感
 */

import { lerp, lerpColor, RGB, rgbToCss } from '../core/theme';

export interface CreatureRenderContext {
  ctx: CanvasRenderingContext2D;
  t: number;
  primaryRgb: RGB;
  secondaryRgb: RGB;
  sonarMix: number;
}

/** 轻量级径向发光点绘制（替代高耗性能的 shadowBlur，零额外帧缓存占用） */
function drawGlowOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: RGB,
  coreAlpha: number
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(255, 255, 255, ${coreAlpha * 0.92})`);
  g.addColorStop(0.28, rgbToCss(rgb, coreAlpha * 0.72));
  g.addColorStop(1, rgbToCss(rgb, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** 1. 透光带 120m：黄金海月水母（半透明琉璃伞膜、四叶马蹄腺体、褶皱口腕与飘曳刺丝） */
export function drawAureliaJellyfish(rc: CreatureRenderContext): void {
  const { ctx, t, primaryRgb, secondaryRgb, sonarMix: sm } = rc;
  const beat = Math.sin(t * 2.4);
  const lagBeat = Math.sin(t * 2.4 - 0.55);
  const bellW = 86 + beat * 11;
  const bellH = 56 - beat * 6;
  const tilt = Math.sin(t * 0.85) * 0.09;

  ctx.save();
  ctx.rotate(tilt);

  // 1) 后层 12 根纤细伞缘刺细胞触丝
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const u = (i / 11) * 2 - 1;
    const bx = u * (bellW * 0.88);
    const by = 4 + Math.abs(u) * 5;
    const len = 96 + (i % 3) * 22;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    for (let s = 1; s <= 6; s++) {
      const f = s / 6;
      const sway = Math.sin(t * 2.6 - f * 3.4 + i * 0.7) * (10 + f * 14) + u * f * 8;
      ctx.lineTo(bx + sway, by + f * len);
    }
    ctx.strokeStyle = rgbToCss(i % 2 === 0 ? primaryRgb : secondaryRgb, lerp(0.32, 0.45, sm));
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // 2) 中层 4 条半透明荷叶褶皱口腕（飘带双边柔波）
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.48;
    const baseX = u * 34;
    const len = 112 + (i % 2) * 18;
    ctx.beginPath();
    ctx.moveTo(baseX, 0);
    for (let s = 1; s <= 8; s++) {
      const f = s / 8;
      const cx = baseX + Math.sin(t * 2.4 - f * 3.8 + i * 1.1) * (12 + f * 15);
      const halfW = (1 - f * 0.65) * (8 + Math.sin(f * 14 - t * 3) * 2.8);
      ctx.lineTo(cx + halfW, f * len);
    }
    for (let s = 8; s >= 1; s--) {
      const f = s / 8;
      const cx = baseX + Math.sin(t * 2.4 - f * 3.8 + i * 1.1) * (12 + f * 15);
      const halfW = (1 - f * 0.65) * (8 + Math.sin(f * 14 - t * 3) * 2.8);
      ctx.lineTo(cx - halfW, f * len);
    }
    ctx.closePath();
    const armGrad = ctx.createLinearGradient(baseX, 0, baseX, len);
    armGrad.addColorStop(0, rgbToCss(secondaryRgb, lerp(0.38, 0.22, sm)));
    armGrad.addColorStop(0.55, rgbToCss(primaryRgb, lerp(0.24, 0.16, sm)));
    armGrad.addColorStop(1, rgbToCss(primaryRgb, 0.03));
    ctx.fillStyle = armGrad;
    ctx.fill();
    ctx.strokeStyle = rgbToCss(secondaryRgb, lerp(0.45, 0.55, sm));
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3) 琉璃伞盖外廓与波浪伞缘
  ctx.beginPath();
  ctx.moveTo(-bellW, 6 + lagBeat * 3);
  ctx.bezierCurveTo(-bellW * 1.04, -bellH * 0.96, -bellW * 0.46, -bellH * 1.24, 0, -bellH * 1.24);
  ctx.bezierCurveTo(bellW * 0.46, -bellH * 1.24, bellW * 1.04, -bellH * 0.96, bellW, 6 + lagBeat * 3);
  // 伞缘微浪裙边
  const lobes = 6;
  for (let i = lobes - 1; i >= 0; i--) {
    const x1 = -bellW + ((i + 1) / lobes) * bellW * 2;
    const x0 = -bellW + (i / lobes) * bellW * 2;
    const mx = (x0 + x1) * 0.5;
    const dip = 13 + lagBeat * 4 + (i % 2 === 0 ? 3 : -1);
    ctx.quadraticCurveTo(mx, dip, x0, 6 + lagBeat * 3);
  }
  ctx.closePath();

  const bellGrad = ctx.createRadialGradient(0, -bellH * 0.52, 8, 0, -10, bellW * 1.15);
  bellGrad.addColorStop(0, rgbToCss(primaryRgb, lerp(0.42, 0.16, sm)));
  bellGrad.addColorStop(0.6, rgbToCss(primaryRgb, lerp(0.18, 0.08, sm)));
  bellGrad.addColorStop(0.92, rgbToCss(secondaryRgb, lerp(0.32, 0.24, sm)));
  bellGrad.addColorStop(1, rgbToCss(primaryRgb, 0.48));
  ctx.fillStyle = bellGrad;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.85);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 4) 伞内放射状透明辐管纹路
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.24);
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, -bellH * 0.85);
    ctx.quadraticCurveTo(i * bellW * 0.16, -bellH * 0.35, i * bellW * 0.26, 6);
    ctx.stroke();
  }

  // 5) 标志性四叶马蹄形发光腺体
  const gonadX = [-30, -11, 11, 30];
  const gonadY = [-24, -33, -33, -24];
  for (let i = 0; i < 4; i++) {
    const gx = gonadX[i] * (bellW / 86);
    const gy = gonadY[i] * (bellH / 56);
    drawGlowOrb(ctx, gx, gy, 18, secondaryRgb, lerp(0.48, 0.34, sm));
    ctx.beginPath();
    ctx.arc(gx, gy, 8.5, Math.PI * 0.18, Math.PI * 1.82);
    ctx.strokeStyle = rgbToCss(secondaryRgb, 0.92);
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // 6) 顶部琉璃水光高光弧
  ctx.beginPath();
  ctx.moveTo(-bellW * 0.46, -bellH * 0.82);
  ctx.quadraticCurveTo(-bellW * 0.15, -bellH * 1.08, bellW * 0.22, -bellH * 0.96);
  ctx.strokeStyle = `rgba(230, 252, 255, ${lerp(0.52, 0.28, sm)})`;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.restore();
}

/** 2. 暮光带 850m：幽灵蛸（吸血鬼乌贼：暗红伞膜披风、扇动耳鳍、清澈湛蓝巨眼与发光卷须） */
export function drawVampireSquid(rc: CreatureRenderContext): void {
  const { ctx, t, primaryRgb, secondaryRgb, sonarMix: sm } = rc;
  const breath = Math.sin(t * 2.1);
  const finFlap = Math.sin(t * 3.4);
  const mantleDeep = lerpColor({ r: 68, g: 16, b: 36 }, { r: 12, g: 64, b: 48 }, sm);
  const mantleMid = lerpColor({ r: 138, g: 34, b: 64 }, { r: 34, g: 158, b: 108 }, sm);
  const mantleEdge = lerpColor(secondaryRgb, primaryRgb, sm);

  ctx.save();
  ctx.rotate(Math.sin(t * 0.9) * 0.05);

  // 1) 头部顶端一对半透明扇动耳状肉鳍
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 24, -72);
    ctx.rotate(side * (-0.35 + finFlap * 0.38));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(side * 28, -22, side * 56, -6, side * 46, 16);
    ctx.bezierCurveTo(side * 34, 28, side * 12, 18, 0, 10);
    ctx.closePath();
    const finG = ctx.createLinearGradient(0, 0, side * 48, 0);
    finG.addColorStop(0, rgbToCss(mantleMid, lerp(0.75, 0.28, sm)));
    finG.addColorStop(1, rgbToCss(mantleEdge, lerp(0.32, 0.18, sm)));
    ctx.fillStyle = finG;
    ctx.fill();
    ctx.strokeStyle = rgbToCss(mantleEdge, 0.78);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  // 2) 下半部张合的暗红伞膜披风与 6 条可见放射状腕足轮廓
  const spread = 104 + breath * 10;
  const armTips: Array<[number, number]> = [
    [-spread, 58 + breath * 8],
    [-spread * 0.64, 84 - breath * 5],
    [-spread * 0.24, 98 + breath * 6],
    [spread * 0.24, 98 + breath * 6],
    [spread * 0.64, 84 - breath * 5],
    [spread, 58 + breath * 8],
  ];

  // 连接腕足的暗红弹性披风
  ctx.beginPath();
  ctx.moveTo(-46, -12);
  ctx.quadraticCurveTo(-84, 24, armTips[0][0], armTips[0][1]);
  for (let i = 0; i < armTips.length - 1; i++) {
    const [x0, y0] = armTips[i];
    const [x1, y1] = armTips[i + 1];
    const mx = (x0 + x1) * 0.5;
    const my = Math.min(y0, y1) - 18 + Math.sin(t * 2.1 + i) * 4;
    ctx.quadraticCurveTo(mx, my, x1, y1);
  }
  ctx.quadraticCurveTo(84, 24, 46, -12);
  ctx.closePath();

  const cloakGrad = ctx.createRadialGradient(0, 18, 12, 0, 42, 126);
  cloakGrad.addColorStop(0, rgbToCss(mantleDeep, lerp(0.92, 0.25, sm)));
  cloakGrad.addColorStop(0.65, rgbToCss(mantleMid, lerp(0.76, 0.18, sm)));
  cloakGrad.addColorStop(1, rgbToCss(mantleEdge, lerp(0.42, 0.35, sm)));
  ctx.fillStyle = cloakGrad;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(mantleEdge, 0.82);
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // 腕足脉络脊线与内侧发光卷须微点
  for (let i = 0; i < armTips.length; i++) {
    const [tx, ty] = armTips[i];
    const sx = (i - 2.5) * 14;
    ctx.beginPath();
    ctx.moveTo(sx, 6);
    ctx.quadraticCurveTo(sx * 1.4 + tx * 0.35, 38, tx, ty);
    ctx.strokeStyle = rgbToCss(mantleEdge, 0.65);
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // 腕足末端发光粘液微光点（吸血鬼乌贼独有防御特征）
    drawGlowOrb(ctx, tx, ty, 13, primaryRgb, lerp(0.55 + breath * 0.18, 0.45, sm));
  }

  // 3) 饱满圆润的圆锥形暗红胶质胴体
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(36, -94, 52, -48, 48, -6);
  ctx.bezierCurveTo(38, 22, -38, 22, -48, -6);
  ctx.bezierCurveTo(-52, -48, -36, -94, 0, -96);
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(-12, -52, 8, 0, -34, 82);
  bodyGrad.addColorStop(0, rgbToCss(mantleEdge, lerp(0.85, 0.25, sm)));
  bodyGrad.addColorStop(0.5, rgbToCss(mantleMid, lerp(0.9, 0.2, sm)));
  bodyGrad.addColorStop(1, rgbToCss(mantleDeep, lerp(0.95, 0.32, sm)));
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(mantleEdge, 0.85);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 胴体两侧微弱蓝色皮肤发光器（photophores）
  const spots: Array<[number, number]> = [
    [-22, -62],
    [22, -62],
    [-31, -34],
    [31, -34],
    [0, -78],
  ];
  for (let i = 0; i < spots.length; i++) {
    const pulse = 0.45 + Math.sin(t * 3 + i * 1.3) * 0.25;
    drawGlowOrb(ctx, spots[i][0], spots[i][1], 9, primaryRgb, pulse);
  }

  // 4) 标志性一对湛蓝通透巨眼（比例大且灵动温驯）
  for (const side of [-1, 1]) {
    const ex = side * 24;
    const ey = -18;
    drawGlowOrb(ctx, ex, ey, 22, primaryRgb, 0.58);

    const irisG = ctx.createRadialGradient(ex - side * 2, ey - 2, 2, ex, ey, 13);
    irisG.addColorStop(0, '#c6f6ff');
    irisG.addColorStop(0.5, rgbToCss(primaryRgb, 0.95));
    irisG.addColorStop(1, '#093458');
    ctx.fillStyle = irisG;
    ctx.beginPath();
    ctx.arc(ex, ey, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // 垂直微椭圆深瞳与晶莹水光点
    ctx.fillStyle = '#030c18';
    ctx.beginPath();
    ctx.ellipse(ex + side * 1.5, ey, 5.2, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(ex - 3.5, ey - 4.2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** 3. 午夜带 2,400m：深海灯笼鮟鱇（粗犷球躯、错落玻璃长牙、共生荧光灯笼及照亮反光） */
export function drawAnglerFish(rc: CreatureRenderContext): void {
  const { ctx, t, primaryRgb, secondaryRgb, sonarMix: sm } = rc;
  const tailWag = Math.sin(t * 3.1) * 14;
  const jawBreath = Math.sin(t * 2.0) * 4;
  const lanternSwayX = Math.sin(t * 2.2) * 7;
  const lanternSwayY = Math.cos(t * 2.8) * 9;
  const lx = 138 + lanternSwayX;
  const ly = -24 + lanternSwayY;

  const skinDark = lerpColor({ r: 16, g: 18, b: 28 }, { r: 8, g: 42, b: 32 }, sm);
  const skinMid = lerpColor({ r: 44, g: 38, b: 56 }, { r: 22, g: 108, b: 78 }, sm);
  const rimLight = lerpColor(primaryRgb, secondaryRgb, 0.35);

  ctx.save();
  ctx.translate(-12, 8);

  // 1) 后置半透明扇形尾鳍（带放射鳍条骨架）
  ctx.beginPath();
  ctx.moveTo(-98, 2);
  ctx.quadraticCurveTo(-132, -28 + tailWag * 0.6, -158, -36 + tailWag);
  ctx.quadraticCurveTo(-144, 4 + tailWag * 0.7, -156, 44 + tailWag);
  ctx.quadraticCurveTo(-128, 34 + tailWag * 0.6, -98, 16);
  ctx.closePath();
  ctx.fillStyle = rgbToCss(skinMid, lerp(0.45, 0.2, sm));
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.65);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 尾鳍精细放射鳍条
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.36);
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-100, 9);
    ctx.quadraticCurveTo(-128, 9 + i * 11 + tailWag * 0.4, -152, 6 + i * 15 + tailWag);
    ctx.stroke();
  }

  // 背鳍与臀鳍
  ctx.beginPath();
  ctx.moveTo(-64, -42);
  ctx.quadraticCurveTo(-86, -74, -104, -46 + tailWag * 0.25);
  ctx.quadraticCurveTo(-92, -32, -78, -22);
  ctx.closePath();
  ctx.fillStyle = rgbToCss(skinMid, 0.38);
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.52);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-58, 48);
  ctx.quadraticCurveTo(-78, 76, -98, 48 + tailWag * 0.25);
  ctx.quadraticCurveTo(-84, 34, -72, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2) 粗犷饱满的球形鱼躯 + 夸张倾斜大下颌轮廓
  ctx.beginPath();
  ctx.moveTo(64, -22); // 上颌尖端
  ctx.bezierCurveTo(46, -68, -28, -74, -68, -36);
  ctx.quadraticCurveTo(-94, -12, -102, 8);
  ctx.quadraticCurveTo(-88, 34, -52, 54);
  ctx.bezierCurveTo(4, 76, 62, 62, 84, 16 + jawBreath); // 凸出大下颌尖
  ctx.quadraticCurveTo(56, 22 + jawBreath * 0.6, 20, 4); // 口腔深处
  ctx.quadraticCurveTo(44, -6, 64, -22);
  ctx.closePath();

  // 受前方荧光灯笼照亮的立体径向渐变着色
  const bodyG = ctx.createRadialGradient(78, -14, 14, -10, 8, 165);
  bodyG.addColorStop(0, rgbToCss(rimLight, lerp(0.45, 0.24, sm)));
  bodyG.addColorStop(0.35, rgbToCss(skinMid, lerp(0.92, 0.26, sm)));
  bodyG.addColorStop(1, rgbToCss(skinDark, lerp(0.96, 0.35, sm)));
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.78);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 口腔内部深暗腔体阴影
  ctx.beginPath();
  ctx.moveTo(62, -19);
  ctx.quadraticCurveTo(34, -2, 16, 4);
  ctx.quadraticCurveTo(48, 22 + jawBreath * 0.5, 78, 15 + jawBreath);
  ctx.quadraticCurveTo(60, 0, 62, -19);
  ctx.fillStyle = 'rgba(3, 6, 12, 0.78)';
  ctx.fill();

  // 3) 错落弯曲的半透明玻璃针状长牙（上颌 + 下颌）
  ctx.lineCap = 'round';
  const upperTeeth = [
    [60, -17, 54, 1],
    [51, -13, 45, 5],
    [41, -9, 36, 3],
    [32, -4, 28, 5],
  ];
  const lowerTeeth = [
    [79, 14 + jawBreath, 74, -10 + jawBreath * 0.5],
    [69, 17 + jawBreath * 0.8, 63, -4 + jawBreath * 0.4],
    [57, 16 + jawBreath * 0.6, 52, -2 + jawBreath * 0.3],
    [44, 13 + jawBreath * 0.5, 41, 0],
    [33, 9 + jawBreath * 0.3, 31, 0],
  ];
  ctx.strokeStyle = `rgba(232, 255, 248, ${lerp(0.9, 0.78, sm)})`;
  for (const [x0, y0, x1, y1] of [...upperTeeth, ...lowerTeeth]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 - 3, (y0 + y1) * 0.5, x1, y1);
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }

  // 4) 侧腹划水小胸鳍（半透明带脉络）
  ctx.save();
  ctx.translate(-18, 24);
  ctx.rotate(Math.sin(t * 2.8) * 0.25);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-24, -12, -38, 10, -20, 22);
  ctx.quadraticCurveTo(-8, 18, 0, 8);
  ctx.closePath();
  ctx.fillStyle = rgbToCss(skinMid, 0.52);
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.6);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // 5) 幽冷小眼（带瞳孔与青光反射）
  ctx.fillStyle = rgbToCss(primaryRgb, 0.9);
  ctx.beginPath();
  ctx.arc(24, -27, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#040910';
  ctx.beginPath();
  ctx.arc(25.6, -27, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(23.2, -28.8, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // 6) 吻前弧形拟饵钓竿（吻触手）与脉冲发光灯笼
  ctx.beginPath();
  ctx.moveTo(34, -52);
  ctx.bezierCurveTo(78, -118, 134, -92, lx, ly);
  ctx.strokeStyle = rgbToCss(secondaryRgb, 0.85);
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 灯笼外部柔和光晕与游离发光丝须
  const pulse = 0.8 + Math.sin(t * 4.2) * 0.2;
  drawGlowOrb(ctx, lx, ly, 66 * pulse, primaryRgb, 0.52);
  drawGlowOrb(ctx, lx, ly, 26 * pulse, secondaryRgb, 0.88);

  // 灯笼水滴实核与 3 根飘动诱饵触丝
  ctx.fillStyle = '#f4fffa';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 2, 5.5, 7.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rgbToCss(primaryRgb, 0.72);
  ctx.lineWidth = 1.1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(lx + i * 3, ly + 8);
    ctx.quadraticCurveTo(lx + i * 8 + Math.sin(t * 4 + i) * 4, ly + 20, lx + i * 6, ly + 30);
    ctx.stroke();
  }

  ctx.restore();
}

/** 4. 深渊带 4,600m：黑巨口发光鱼（18节脊柱行波黑龙躯体、眼下远红探照灯、发光下颌须与双排侧线发光器） */
export function drawBlackDragonfish(rc: CreatureRenderContext): void {
  const { ctx, t, primaryRgb, secondaryRgb, sonarMix: sm } = rc;
  const segCount = 17;
  const xs: number[] = new Array(segCount);
  const ys: number[] = new Array(segCount);
  const ws: number[] = new Array(segCount);

  for (let i = 0; i < segCount; i++) {
    const f = i / (segCount - 1);
    xs[i] = 132 - f * 292;
    ys[i] = Math.sin(t * 3.4 - f * 5.2) * (5 + f * f * 26);
    // 头部饱满、躯干修长渐细至尾柄
    ws[i] = f < 0.16 ? 13 + f * 30 : Math.max(2.6, 17.8 * Math.pow(1 - (f - 0.16) / 0.84, 0.88));
  }

  const headAngle = Math.atan2(ys[0] - ys[2], xs[0] - xs[2]);
  const hx = xs[0];
  const hy = ys[0];

  ctx.save();

  // 1) 眼下远红光发光器向前投射的隐秘“705nm 红色夜视探照光束”
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headAngle);
  const beamG = ctx.createLinearGradient(12, 6, 145, 18);
  beamG.addColorStop(0, rgbToCss(primaryRgb, lerp(0.38, 0.25, sm)));
  beamG.addColorStop(0.6, rgbToCss(primaryRgb, lerp(0.11, 0.08, sm)));
  beamG.addColorStop(1, rgbToCss(primaryRgb, 0));
  ctx.fillStyle = beamG;
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(148, -28);
  ctx.lineTo(148, 44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2) 后置薄纱状背鳍、臀鳍与深叉丝带尾鳍
  const tx = xs[segCount - 1];
  const ty = ys[segCount - 1];
  const tailAngle = Math.atan2(ty - ys[segCount - 3], tx - xs[segCount - 3]);
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(tailAngle);
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.quadraticCurveTo(22, -26, 46, -32);
  ctx.quadraticCurveTo(24, -6, 16, 0);
  ctx.quadraticCurveTo(24, 6, 46, 32);
  ctx.quadraticCurveTo(22, 26, 0, 3);
  ctx.closePath();
  ctx.fillStyle = rgbToCss(secondaryRgb, lerp(0.24, 0.18, sm));
  ctx.fill();
  ctx.strokeStyle = rgbToCss(secondaryRgb, 0.58);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // 后段对称背鳍与臀鳍
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(xs[10], ys[10] + side * ws[10]);
    ctx.quadraticCurveTo(xs[12] - 8, ys[12] + side * (ws[12] + 24), xs[15], ys[15] + side * ws[15]);
    ctx.closePath();
    ctx.fillStyle = rgbToCss(secondaryRgb, 0.18);
    ctx.fill();
    ctx.strokeStyle = rgbToCss(secondaryRgb, 0.45);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 3) 由脊柱法向量包络而成的天鹅绒黑修长鱼身
  const upperX: number[] = [];
  const upperY: number[] = [];
  const lowerX: number[] = [];
  const lowerY: number[] = [];

  for (let i = 0; i < segCount; i++) {
    const iPrev = Math.max(0, i - 1);
    const iNext = Math.min(segCount - 1, i + 1);
    const dx = xs[iPrev] - xs[iNext];
    const dy = ys[iPrev] - ys[iNext];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    upperX.push(xs[i] + nx * ws[i]);
    upperY.push(ys[i] + ny * ws[i]);
    lowerX.push(xs[i] - nx * ws[i]);
    lowerY.push(ys[i] - ny * ws[i]);
  }

  ctx.beginPath();
  ctx.moveTo(upperX[0], upperY[0]);
  for (let i = 1; i < segCount; i++) {
    ctx.lineTo(upperX[i], upperY[i]);
  }
  for (let i = segCount - 1; i >= 0; i--) {
    ctx.lineTo(lowerX[i], lowerY[i]);
  }
  ctx.closePath();

  const bodyDark = lerpColor({ r: 10, g: 13, b: 22 }, { r: 8, g: 48, b: 36 }, sm);
  const bodySheen = lerpColor({ r: 34, g: 42, b: 64 }, { r: 32, g: 150, b: 108 }, sm);
  const dragonGrad = ctx.createLinearGradient(0, -34, 0, 34);
  dragonGrad.addColorStop(0, rgbToCss(bodySheen, lerp(0.95, 0.35, sm)));
  dragonGrad.addColorStop(0.5, rgbToCss(bodyDark, lerp(0.96, 0.25, sm)));
  dragonGrad.addColorStop(1, rgbToCss(bodySheen, lerp(0.88, 0.32, sm)));
  ctx.fillStyle = dragonGrad;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(lerpColor(secondaryRgb, primaryRgb, 0.35), 0.72);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 4) 沿腹侧动态分布的两排珍珠状生物发光器（photophores）
  for (let i = 2; i <= 14; i++) {
    const px = lerp(xs[i], lowerX[i], 0.62);
    const py = lerp(ys[i], lowerY[i], 0.62);
    const twinkle = 0.55 + Math.sin(t * 4.5 - i * 0.65) * 0.32;
    const isRed = i % 3 === 0;
    drawGlowOrb(ctx, px, py, isRed ? 8.5 : 7, isRed ? primaryRgb : secondaryRgb, twinkle);
  }

  // 5) 凶悍掠食者头部、微露玻璃针牙、下颌发光长须与眼下远红光发光器
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headAngle);

  // 尖锐上颌与扩张下颌
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.quadraticCurveTo(22, -16, 42, -5);
  ctx.lineTo(14, 3);
  ctx.lineTo(44, 15);
  ctx.quadraticCurveTo(18, 22, -6, 14);
  ctx.closePath();
  ctx.fillStyle = rgbToCss(bodyDark, lerp(0.96, 0.35, sm));
  ctx.fill();
  ctx.strokeStyle = rgbToCss(secondaryRgb, 0.78);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 锐利细针牙
  ctx.strokeStyle = 'rgba(235, 248, 255, 0.88)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const tx0 = 18 + i * 6;
    ctx.beginPath();
    ctx.moveTo(tx0, -3 + i * 0.4);
    ctx.lineTo(tx0 - 2, 4);
    ctx.moveTo(tx0 + 2, 12);
    ctx.lineTo(tx0, 5);
    ctx.stroke();
  }

  // 下颌垂曳发光触须（barbel）
  const barbelSway = Math.sin(t * 3.1) * 10;
  ctx.beginPath();
  ctx.moveTo(16, 17);
  ctx.bezierCurveTo(22, 42, -6 + barbelSway, 56, 12 + barbelSway * 1.4, 72);
  ctx.strokeStyle = rgbToCss(secondaryRgb, 0.75);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawGlowOrb(ctx, 12 + barbelSway * 1.4, 72, 16, secondaryRgb, 0.85);

  // 冷冽深眼
  ctx.fillStyle = rgbToCss(secondaryRgb, 0.88);
  ctx.beginPath();
  ctx.arc(14, -6, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#050810';
  ctx.beginPath();
  ctx.arc(15, -6, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // 标志性眼下泪滴状远红光发光器（705nm 猩红核心）
  drawGlowOrb(ctx, 14, 4.5, 17, primaryRgb, 0.92);
  ctx.fillStyle = '#ffd6dc';
  ctx.beginPath();
  ctx.ellipse(14, 4.5, 4.4, 2.6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

/** 5. 超深渊带 10,400m：马里亚纳超深渊狮子鱼（半透明胶质躯体、透视软骨脊柱肋骨与蝶翼大胸鳍） */
export function drawMarianaSnailfish(rc: CreatureRenderContext): void {
  const { ctx, t, primaryRgb, secondaryRgb, sonarMix: sm } = rc;
  const segCount = 16;
  const xs: number[] = new Array(segCount);
  const ys: number[] = new Array(segCount);
  const ws: number[] = new Array(segCount);

  for (let i = 0; i < segCount; i++) {
    const f = i / (segCount - 1);
    xs[i] = 112 - f * 268;
    ys[i] = Math.sin(t * 2.8 - f * 4.4) * (3 + f * f * 24);
    // 狮子鱼特有的圆润大头蝌蚪状体型，向后极柔顺收细
    if (f < 0.24) {
      ws[i] = 14 + Math.sin((f / 0.24) * Math.PI * 0.65) * 29;
    } else {
      ws[i] = Math.max(2.2, 41 * Math.pow(1 - (f - 0.24) / 0.76, 1.38));
    }
  }

  const upperX: number[] = [];
  const upperY: number[] = [];
  const lowerX: number[] = [];
  const lowerY: number[] = [];
  const finUpX: number[] = [];
  const finUpY: number[] = [];
  const finDnX: number[] = [];
  const finDnY: number[] = [];

  for (let i = 0; i < segCount; i++) {
    const iPrev = Math.max(0, i - 1);
    const iNext = Math.min(segCount - 1, i + 1);
    const dx = xs[iPrev] - xs[iNext];
    const dy = ys[iPrev] - ys[iNext];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    upperX.push(xs[i] + nx * ws[i]);
    upperY.push(ys[i] + ny * ws[i]);
    lowerX.push(xs[i] - nx * ws[i]);
    lowerY.push(ys[i] - ny * ws[i]);

    const f = i / (segCount - 1);
    const finSpread = f < 0.22 ? 0 : Math.sin(((f - 0.22) / 0.78) * Math.PI) * 20 + 6;
    finUpX.push(xs[i] + nx * (ws[i] + finSpread));
    finUpY.push(ys[i] + ny * (ws[i] + finSpread));
    finDnX.push(xs[i] - nx * (ws[i] + finSpread * 0.92));
    finDnY.push(ys[i] - ny * (ws[i] + finSpread * 0.92));
  }

  const pinkGlow = lerpColor({ r: 230, g: 168, b: 196 }, primaryRgb, sm);

  ctx.save();

  // 1) 外层环绕全身后段的轻纱状合生背/臀/尾鳍膜
  ctx.beginPath();
  ctx.moveTo(upperX[3], upperY[3]);
  for (let i = 4; i < segCount; i++) {
    ctx.lineTo(finUpX[i], finUpY[i]);
  }
  ctx.lineTo(xs[segCount - 1] - 24, ys[segCount - 1] + Math.sin(t * 2.8 - 4.8) * 6);
  for (let i = segCount - 1; i >= 4; i--) {
    ctx.lineTo(finDnX[i], finDnY[i]);
  }
  ctx.lineTo(lowerX[3], lowerY[3]);
  ctx.closePath();

  const veilG = ctx.createLinearGradient(40, 0, -170, 0);
  veilG.addColorStop(0, rgbToCss(primaryRgb, lerp(0.18, 0.14, sm)));
  veilG.addColorStop(0.6, rgbToCss(secondaryRgb, lerp(0.22, 0.12, sm)));
  veilG.addColorStop(1, rgbToCss(primaryRgb, 0.05));
  ctx.fillStyle = veilG;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.42);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // 2) 半透明胶质躯体（耐压凝胶苍白微透光感）
  ctx.beginPath();
  ctx.moveTo(xs[0] + 18, ys[0] + 4);
  ctx.quadraticCurveTo(xs[0] + 16, ys[0] - 22, upperX[1], upperY[1]);
  for (let i = 2; i < segCount; i++) {
    ctx.lineTo(upperX[i], upperY[i]);
  }
  for (let i = segCount - 1; i >= 1; i--) {
    ctx.lineTo(lowerX[i], lowerY[i]);
  }
  ctx.quadraticCurveTo(xs[0] + 14, ys[0] + 28, xs[0] + 18, ys[0] + 4);
  ctx.closePath();

  const gelG = ctx.createRadialGradient(xs[2], ys[2] - 8, 8, xs[4], ys[4], 150);
  gelG.addColorStop(0, rgbToCss(primaryRgb, lerp(0.42, 0.2, sm)));
  gelG.addColorStop(0.48, rgbToCss(secondaryRgb, lerp(0.25, 0.12, sm)));
  gelG.addColorStop(1, rgbToCss(primaryRgb, 0.08));
  ctx.fillStyle = gelG;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.82);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 3) 透视显现的半透明粉青内脏囊（马里亚纳狮子鱼极高辨识度特征）
  drawGlowOrb(ctx, xs[2] - 8, ys[2] + 8, 30, pinkGlow, lerp(0.45, 0.25, sm));
  ctx.beginPath();
  ctx.ellipse(xs[2] - 8, ys[2] + 9, 21, 14, 0.15, 0, Math.PI * 2);
  ctx.fillStyle = rgbToCss(pinkGlow, lerp(0.28, 0.14, sm));
  ctx.fill();

  // 4) 透视柔软中轴脊椎软骨与精致弧形肋骨微影
  ctx.beginPath();
  ctx.moveTo(xs[1], ys[1] - 4);
  for (let i = 2; i < segCount - 1; i++) {
    ctx.lineTo(xs[i], ys[i]);
  }
  ctx.strokeStyle = `rgba(225, 250, 255, ${lerp(0.68, 0.82, sm)})`;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 精致透明脊椎节与弧形肋骨
  ctx.strokeStyle = `rgba(210, 244, 255, ${lerp(0.38, 0.56, sm)})`;
  ctx.lineWidth = 1.1;
  for (let i = 3; i <= 11; i++) {
    const ribLen = ws[i] * 0.64;
    ctx.beginPath();
    ctx.moveTo(xs[i], ys[i]);
    ctx.quadraticCurveTo(xs[i] - 5, ys[i] - ribLen * 0.5, xs[i] - 9, ys[i] - ribLen);
    ctx.moveTo(xs[i], ys[i]);
    ctx.quadraticCurveTo(xs[i] - 5, ys[i] + ribLen * 0.5, xs[i] - 9, ys[i] + ribLen);
    ctx.stroke();
  }

  // 5) 宽大如蝶翼般舒展摆动的透明扇形大胸鳍（带细腻放射鳍条）
  const pecWave = Math.sin(t * 2.5) * 0.18;
  ctx.save();
  ctx.translate(xs[2] + 6, ys[2] + 12);
  ctx.rotate(0.28 + pecWave);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-10, -24, -62, -18, -76, 12);
  ctx.bezierCurveTo(-56, 36, -12, 34, 4, 12);
  ctx.closePath();

  const pecG = ctx.createRadialGradient(-18, 6, 4, -32, 8, 62);
  pecG.addColorStop(0, rgbToCss(primaryRgb, lerp(0.38, 0.22, sm)));
  pecG.addColorStop(0.7, rgbToCss(secondaryRgb, lerp(0.18, 0.14, sm)));
  pecG.addColorStop(1, rgbToCss(primaryRgb, 0.04));
  ctx.fillStyle = pecG;
  ctx.fill();
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.72);
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 扇形胸鳍放射状精细鳍条
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.34);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 6; i++) {
    const a = -0.35 + i * 0.22;
    ctx.beginPath();
    ctx.moveTo(-2, 4);
    ctx.lineTo(-Math.cos(a) * 64, 4 + Math.sin(a) * 44);
    ctx.stroke();
  }
  ctx.restore();

  // 6) 纯黑清澈小圆眼与温润吻部微笑唇线
  const ex = xs[0] - 2;
  const ey = ys[0] - 7;
  ctx.fillStyle = '#040a12';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 250, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(ex - 1.3, ey - 1.4, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(xs[0] + 17, ys[0] + 8);
  ctx.quadraticCurveTo(xs[0] + 6, ys[0] + 13, xs[0] - 2, ys[0] + 9);
  ctx.strokeStyle = rgbToCss(primaryRgb, 0.65);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

/** 统一分发绘制五层深海代表生物 */
export function drawDeepCreatureMorphology(id: string, rc: CreatureRenderContext): void {
  switch (id) {
    case 'aurelia':
      drawAureliaJellyfish(rc);
      break;
    case 'vampire':
      drawVampireSquid(rc);
      break;
    case 'angler':
      drawAnglerFish(rc);
      break;
    case 'dragonfish':
      drawBlackDragonfish(rc);
      break;
    default:
      drawMarianaSnailfish(rc);
      break;
  }
}
