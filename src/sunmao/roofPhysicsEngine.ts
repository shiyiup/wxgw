/**
 * 宋《营造法式》抬梁式飞檐举折与木构承重力学实验引擎
 * 严格按建筑学剖面规制与“举折法”（头缝折十分之一、次缝折二十分之一）建模：
 * 屋瓦荷载 → 檐椽/飞子 → 脊槫/上平槫/下平槫/橑檐槫 → 梁架/蜀柱/斗拱出跳 → 金柱/檐柱 → 台基
 * 确保屋面椽子严密压于各级圆槫与斗拱顶端橑檐槫之上，绝不穿模悬空
 */

import { clamp, lerpColor, RgbColor, rgbToCss } from '../core/theme';

export interface RoofParams {
  pitchRatio: number; // 举高比：0.22 ~ 0.48
  eaveSpan: number; // 出檐深远：1.2 ~ 3.6 米
  loadKn: number; // 屋顶瓦雪荷载：20 ~ 100 千牛
}

export interface RoofMetrics {
  moment: number;
  dampRate: number;
  drainGrade: string;
  safetyState: string;
}

interface Point2D {
  x: number;
  y: number;
}

export class RoofPhysicsEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private params: RoofParams = { pitchRatio: 0.33, eaveSpan: 2.4, loadKn: 48 };
  private themeMix = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法初始化飞檐举折力学画布');
    this.ctx = ctx;
    this.render();
  }

  public setThemeMix(mix: number): void {
    this.themeMix = clamp(mix, 0, 1);
    this.render();
  }

  public setParams(next: Partial<RoofParams>): RoofMetrics {
    this.params = { ...this.params, ...next };
    const metrics = this.computeMetrics();
    this.render();
    return metrics;
  }

  public computeMetrics(): RoofMetrics {
    const { pitchRatio, eaveSpan, loadKn } = this.params;
    // 出檐悬挑抗弯力矩（kN·m）
    const moment = Number((loadKn * eaveSpan * (0.86 + (eaveSpan - 1.2) * 0.08)).toFixed(1));
    // 斗拱挑檐叠加杠杆卸载效率
    const dampRate = clamp(56 + (1 - Math.abs(pitchRatio - 0.33) * 1.8) * 17 + eaveSpan * 1.8, 44, 79);
    const drainGrade =
      pitchRatio >= 0.37
        ? '极迅（陡坡飞泻）'
        : pitchRatio >= 0.29
          ? '优良（宋式典制）'
          : '平缓（唐风宽展）';
    const stressIndex = moment / 215;
    const safetyState =
      stressIndex < 0.7 ? '稳如磐石' : stressIndex < 1.04 ? '斗拱满载平衡' : '逼近极限（需增昂）';
    return {
      moment,
      dampRate: Number(dampRate.toFixed(1)),
      drainGrade,
      safetyState,
    };
  }

  private render(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const m = this.themeMix;
    const { pitchRatio, eaveSpan, loadKn } = this.params;

    // 1. 双境连续融合配色（暮阁烛影 ↔ 营造白描）
    const bgCol = rgbToCss(lerpColor({ r: 24, g: 17, b: 14 }, { r: 247, g: 242, b: 229 }, m));
    const gridCol = rgbToCss(lerpColor({ r: 217, g: 155, b: 82 }, { r: 42, g: 56, b: 56 }, m), 0.07);
    const woodDark = rgbToCss(lerpColor({ r: 122, g: 64, b: 36 }, { r: 224, g: 215, b: 194 }, m));
    const woodMid = rgbToCss(lerpColor({ r: 168, g: 98, b: 52 }, { r: 236, g: 228, b: 208 }, m));
    const woodLight = rgbToCss(lerpColor({ r: 214, g: 148, b: 82 }, { r: 245, g: 239, b: 224 }, m));
    const strokeMain = rgbToCss(lerpColor({ r: 235, g: 192, b: 132 }, { r: 30, g: 38, b: 38 }, m));
    const textMain = rgbToCss(lerpColor({ r: 238, g: 220, b: 192 }, { r: 34, g: 44, b: 44 }, m));
    const textMuted = rgbToCss(lerpColor({ r: 176, g: 152, b: 126 }, { r: 96, g: 108, b: 104 }, m));

    // 根据力学负载计算应力热力色（青绿安全 → 琥珀满载 → 朱红预警）
    const stressRatio = clamp((loadKn * eaveSpan) / 255, 0, 1);
    const stressRgb: RgbColor =
      stressRatio < 0.55
        ? lerpColor({ r: 72, g: 176, b: 134 }, { r: 226, g: 162, b: 64 }, stressRatio / 0.55)
        : lerpColor({ r: 226, g: 162, b: 64 }, { r: 218, g: 72, b: 52 }, (stressRatio - 0.55) / 0.45);
    const stressColor = rgbToCss(stressRgb);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = bgCol;
    ctx.fillRect(0, 0, w, h);

    // 营造制图方格底纹
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < w; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 40; y < h; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // 2. 精确建筑剖面基准坐标（半幅抬梁构架：左为正脊中轴，右为出挑飞檐）
    const floorY = 398;
    const ridgeX = 128; // 殿堂中轴（正脊中心线）
    const jinColX = 286; // 殿内金柱中心
    const yanColX = 516; // 外檐立柱中心
    const colTopY = 250; // 柱头顶面

    // 斗拱最外挑承托「橑檐槫」中心（随出檐深远动态调节挑距）
    const dougongOutreach = 30 + (eaveSpan - 1.2) * 20; // 30 ~ 78 px
    const purlinR = 8; // 圆形檩条（槫）剖面半径
    const liaoyanP: Point2D = { x: yanColX + dougongOutreach, y: 196 };

    // 依据《营造法式》“举折法”严格计算四道槫心坐标：P3(脊槫) → P2(上平槫) → P1(下平槫) → P0(橑檐槫)
    const halfSpan = liaoyanP.x - ridgeX;
    const totalLift = clamp(halfSpan * pitchRatio * 0.72, 62, 146);
    const ridgeP: Point2D = { x: ridgeX, y: liaoyanP.y - totalLift };

    // 基准斜直线高度函数（未“折”前的直坡屋面）
    const lineYAt = (tFromRidge: number) => ridgeP.y + (liaoyanP.y - ridgeP.y) * tFromRidge;

    // 第一缝「上平槫」：距正脊 1/3 跨，向下折减总举高之 1/10（营造法式头缝折十分之一）
    const shangPingP: Point2D = {
      x: ridgeX + halfSpan * (1 / 3),
      y: lineYAt(1 / 3) + totalLift * 0.1,
    };

    // 第二缝「下平槫」：距正脊 2/3 跨，在上平槫与橑檐槫连线上再向下折减总举高之 1/20
    const midLineFromP2 = shangPingP.y + (liaoyanP.y - shangPingP.y) * 0.5;
    const xiaPingP: Point2D = {
      x: ridgeX + halfSpan * (2 / 3),
      y: midLineFromP2 + totalLift * 0.055,
    };

    // 飞檐末端：自橑檐槫向外沿下平槫→橑檐槫斜率挑出檐椽，末尾反翘飞子
    const slopeDx = liaoyanP.x - xiaPingP.x;
    const slopeDy = liaoyanP.y - xiaPingP.y;
    const slopeLen = Math.hypot(slopeDx, slopeDy) || 1;
    const ux = slopeDx / slopeLen;
    const uy = slopeDy / slopeLen;
    const eaveTailLen = 36 + (eaveSpan - 1.2) * 28;
    const eaveEndP: Point2D = {
      x: liaoyanP.x + ux * eaveTailLen,
      y: liaoyanP.y + uy * eaveTailLen,
    };
    const feiziTipP: Point2D = {
      x: eaveEndP.x + 28,
      y: eaveEndP.y - 16 - (eaveSpan - 1.2) * 3.5,
    };

    // 3. 绘殿堂正脊中轴点划线与台基
    ctx.save();
    ctx.setLineDash([8, 5, 2, 5]);
    ctx.strokeStyle = textMuted;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ridgeX, 24);
    ctx.lineTo(ridgeX, floorY + 12);
    ctx.stroke();
    ctx.restore();

    // 台基石台
    ctx.fillStyle = rgbToCss(lerpColor({ r: 58, g: 46, b: 38 }, { r: 214, g: 206, b: 188 }, m));
    ctx.strokeStyle = strokeMain;
    ctx.lineWidth = 1.5;
    ctx.fillRect(58, floorY, w - 116, 18);
    ctx.strokeRect(58, floorY, w - 116, 18);

    // 4. 绘金柱、檐柱与石柱础
    const drawColumn = (cx: number, topY: number, colW: number) => {
      ctx.fillStyle = woodDark;
      ctx.strokeStyle = strokeMain;
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - colW / 2, topY, colW, floorY - topY - 12);
      ctx.strokeRect(cx - colW / 2, topY, colW, floorY - topY - 12);
      // 梯形石柱础
      ctx.fillStyle = rgbToCss(lerpColor({ r: 88, g: 76, b: 68 }, { r: 196, g: 188, b: 170 }, m));
      ctx.beginPath();
      ctx.moveTo(cx - colW * 0.72, floorY);
      ctx.lineTo(cx + colW * 0.72, floorY);
      ctx.lineTo(cx + colW * 0.54, floorY - 12);
      ctx.lineTo(cx - colW * 0.54, floorY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    drawColumn(jinColX, colTopY, 24);
    drawColumn(yanColX, colTopY, 26);

    // 5. 绘檐柱顶「铺作层（柱头斗拱）」——真正承托橑檐槫与大梁！
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = strokeMain;

    // 5.1 栌斗（倒梯形坐斗，稳坐檐柱顶 y=250 → 236）
    ctx.fillStyle = woodMid;
    ctx.beginPath();
    ctx.moveTo(yanColX - 15, colTopY);
    ctx.lineTo(yanColX + 15, colTopY);
    ctx.lineTo(yanColX + 21, colTopY - 14);
    ctx.lineTo(yanColX - 21, colTopY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5.2 头跳华拱（向外挑出一半挑距，y=236 → 224）
    const hop1Left = yanColX - 36;
    const hop1Right = yanColX + dougongOutreach * 0.62;
    ctx.fillStyle = woodMid;
    ctx.fillRect(hop1Left, colTopY - 26, hop1Right - hop1Left, 12);
    ctx.strokeRect(hop1Left, colTopY - 26, hop1Right - hop1Left, 12);

    // 5.3 二跳斜挑下昂（应力核心杠杆件：内尾压于明栿下方，外端托起橑檐槫座斗！）
    const angRight = liaoyanP.x + 12;
    const angLeft = yanColX - 48;
    ctx.fillStyle = stressColor;
    ctx.beginPath();
    ctx.moveTo(angLeft, colTopY - 38);
    ctx.lineTo(angRight, liaoyanP.y + purlinR + 10);
    ctx.lineTo(angRight - 4, liaoyanP.y + purlinR + 22);
    ctx.lineTo(angLeft, colTopY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5.4 最外挑「撩檐交互斗」（紧贴橑檐槫正下方，将屋檐重力无缝压入斗拱！）
    const topDouY = liaoyanP.y + purlinR;
    ctx.fillStyle = woodLight;
    ctx.beginPath();
    ctx.moveTo(liaoyanP.x - 10, topDouY + 11);
    ctx.lineTo(liaoyanP.x + 10, topDouY + 11);
    ctx.lineTo(liaoyanP.x + 14, topDouY);
    ctx.lineTo(liaoyanP.x - 14, topDouY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 6. 绘抬梁式大木三级梁架（大栿 → 中平梁 → 脊蜀柱与宋式叉手），每一根槫都有严密实体支撑！
    // 6.1 底层大梁（四椽栿/乳栿，横贯殿内正脊至檐柱斗拱内挑）
    const mainBeamY = colTopY - 38;
    const mainBeamH = 18;
    ctx.fillStyle = woodDark;
    ctx.fillRect(ridgeX - 8, mainBeamY, yanColX - ridgeX + 22, mainBeamH);
    ctx.strokeRect(ridgeX - 8, mainBeamY, yanColX - ridgeX + 22, mainBeamH);

    // 6.2 支撑「下平槫 P1」的矮蜀柱/驼峰（从大梁顶竖直精准顶到 P1 底面）
    const p1FootY = mainBeamY;
    const p1SupportH = p1FootY - (xiaPingP.y + purlinR);
    if (p1SupportH > 4) {
      ctx.fillStyle = woodMid;
      ctx.fillRect(xiaPingP.x - 9, xiaPingP.y + purlinR, 18, p1SupportH);
      ctx.strokeRect(xiaPingP.x - 9, xiaPingP.y + purlinR, 18, p1SupportH);
    }

    // 6.3 中层平梁（位于上平槫下方，两端精准落于下平槫蜀柱/金柱驼峰之上）
    const upperBeamY = Math.min(mainBeamY - 26, Math.max(shangPingP.y + purlinR + 12, xiaPingP.y + 8));
    const upperBeamH = 15;
    const upperBeamRight = Math.max(shangPingP.x + 26, jinColX + 20);

    // 金柱顶向上延伸立柱/瓜柱托起中层平梁
    if (mainBeamY - (upperBeamY + upperBeamH) > 2) {
      ctx.fillStyle = woodMid;
      ctx.fillRect(jinColX - 10, upperBeamY + upperBeamH, 20, mainBeamY - (upperBeamY + upperBeamH));
      ctx.strokeRect(jinColX - 10, upperBeamY + upperBeamH, 20, mainBeamY - (upperBeamY + upperBeamH));
    }

    ctx.fillStyle = woodMid;
    ctx.fillRect(ridgeX - 8, upperBeamY, upperBeamRight - ridgeX + 8, upperBeamH);
    ctx.strokeRect(ridgeX - 8, upperBeamY, upperBeamRight - ridgeX + 8, upperBeamH);

    // 6.4 支撑「上平槫 P2」的驼峰短柱（严密顶托 P2 底面）
    const p2SupportH = upperBeamY - (shangPingP.y + purlinR);
    if (p2SupportH > 2) {
      ctx.fillStyle = woodLight;
      ctx.fillRect(shangPingP.x - 8, shangPingP.y + purlinR, 16, p2SupportH);
      ctx.strokeRect(shangPingP.x - 8, shangPingP.y + purlinR, 16, p2SupportH);
    }

    // 6.5 顶层「脊蜀柱 + 宋式斜叉手」（自中层平梁精准托起最高处的脊槫 P3）
    const ridgeColH = upperBeamY - (ridgeP.y + purlinR);
    if (ridgeColH > 4) {
      ctx.fillStyle = woodLight;
      ctx.fillRect(ridgeX - 8, ridgeP.y + purlinR, 16, ridgeColH);
      ctx.strokeRect(ridgeX - 8, ridgeP.y + purlinR, 16, ridgeColH);

      // 宋式标志性「叉手」斜撑（自平梁右侧斜撑至脊槫侧下）
      ctx.beginPath();
      ctx.moveTo(ridgeX + 7, ridgeP.y + purlinR + 4);
      ctx.lineTo(Math.min(shangPingP.x - 10, ridgeX + 64), upperBeamY);
      ctx.lineWidth = 7;
      ctx.strokeStyle = woodMid;
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = strokeMain;
      ctx.stroke();
    }

    // 7. 绘举折参考基准斜虚线（从脊槫顶到橑檐槫顶，直观展示“折”出的反宇弧度！）
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = rgbToCss(lerpColor({ r: 224, g: 168, b: 92 }, { r: 168, g: 52, b: 38 }, m), 0.45);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ridgeP.x, ridgeP.y - purlinR);
    ctx.lineTo(liaoyanP.x, liaoyanP.y - purlinR);
    ctx.stroke();
    ctx.restore();

    // 8. 绘四枚圆形檩条（脊槫、上平槫、下平槫、橑檐槫）
    const purlins: Array<{ pt: Point2D; name: string; highlight?: boolean }> = [
      { pt: ridgeP, name: '脊槫' },
      { pt: shangPingP, name: '上平槫' },
      { pt: xiaPingP, name: '下平槫' },
      { pt: liaoyanP, name: '橑檐槫', highlight: true },
    ];
    for (const p of purlins) {
      ctx.fillStyle = p.highlight ? stressColor : woodLight;
      ctx.strokeStyle = strokeMain;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.pt.x, p.pt.y, purlinR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 檩心木纹圆点
      ctx.fillStyle = strokeMain;
      ctx.beginPath();
      ctx.arc(p.pt.x, p.pt.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. 绘严格压在 4 枚圆槫顶部外切面之上的「举折屋面椽子与飞檐反翘」（绝不穿透斗拱！）
    // 计算屋面椽底线（严格位于每个圆槫顶面 y - purlinR 处！）
    const roofPts: Point2D[] = [
      { x: ridgeP.x - 10, y: ridgeP.y - purlinR - 2 },
      { x: ridgeP.x, y: ridgeP.y - purlinR },
      { x: shangPingP.x, y: shangPingP.y - purlinR },
      { x: xiaPingP.x, y: xiaPingP.y - purlinR },
      { x: liaoyanP.x, y: liaoyanP.y - purlinR },
      { x: eaveEndP.x, y: eaveEndP.y - purlinR },
    ];

    // 实木椽子层（厚 9px，压在四枚槫顶之上）
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(roofPts[0].x, roofPts[0].y - 5);
    for (let i = 1; i < roofPts.length; i++) {
      ctx.lineTo(roofPts[i].x, roofPts[i].y - 5);
    }
    ctx.lineWidth = 10;
    ctx.strokeStyle = rgbToCss(lerpColor({ r: 222, g: 164, b: 92 }, { r: 36, g: 46, b: 46 }, m));
    ctx.stroke();

    // 椽子底缘实线，清晰呈现与四道圆槫顶部严密相切的接触关系
    ctx.beginPath();
    ctx.moveTo(roofPts[1].x, roofPts[1].y);
    for (let i = 2; i < roofPts.length; i++) {
      ctx.lineTo(roofPts[i].x, roofPts[i].y);
    }
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeMain;
    ctx.stroke();

    // 飞子椽反翘末端（接于檐椽末端微微飞举）
    ctx.beginPath();
    ctx.moveTo(eaveEndP.x - 6, eaveEndP.y - purlinR - 4);
    ctx.quadraticCurveTo(eaveEndP.x + 12, eaveEndP.y - purlinR - 6, feiziTipP.x, feiziTipP.y - purlinR);
    ctx.lineWidth = 7;
    ctx.strokeStyle = rgbToCss(lerpColor({ r: 238, g: 184, b: 108 }, { r: 30, g: 38, b: 38 }, m));
    ctx.stroke();

    // 屋面青瓦表层叠线（随荷载加厚示意）
    const tileThick = 3 + (loadKn / 100) * 5;
    ctx.beginPath();
    ctx.moveTo(roofPts[0].x, roofPts[0].y - 12);
    for (let i = 1; i < roofPts.length; i++) {
      ctx.lineTo(roofPts[i].x, roofPts[i].y - 12);
    }
    ctx.quadraticCurveTo(eaveEndP.x + 12, eaveEndP.y - purlinR - 14, feiziTipP.x + 2, feiziTipP.y - purlinR - 8);
    ctx.lineWidth = tileThick;
    ctx.strokeStyle = rgbToCss(lerpColor({ r: 108, g: 126, b: 132 }, { r: 78, g: 88, b: 86 }, m), 0.78);
    ctx.stroke();
    ctx.restore();

    // 10. 绘屋面均布瓦雪荷载力矢（向下压向椽面）与斗拱→立柱轴向传力导引箭头
    const arrowLen = 16 + (loadKn / 100) * 28;
    const loadPoints: Point2D[] = [
      { x: (ridgeP.x + shangPingP.x) * 0.5, y: (ridgeP.y + shangPingP.y) * 0.5 - purlinR - 16 },
      { x: (shangPingP.x + xiaPingP.x) * 0.5, y: (shangPingP.y + xiaPingP.y) * 0.5 - purlinR - 16 },
      { x: (xiaPingP.x + liaoyanP.x) * 0.5, y: (xiaPingP.y + liaoyanP.y) * 0.5 - purlinR - 16 },
      { x: liaoyanP.x + 12, y: liaoyanP.y - purlinR - 16 },
    ];

    ctx.strokeStyle = stressColor;
    ctx.fillStyle = stressColor;
    ctx.lineWidth = 2;
    for (const lp of loadPoints) {
      ctx.beginPath();
      ctx.moveTo(lp.x, lp.y - arrowLen);
      ctx.lineTo(lp.x, lp.y - 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lp.x - 4.5, lp.y - 11);
      ctx.lineTo(lp.x + 4.5, lp.y - 11);
      ctx.lineTo(lp.x, lp.y - 2);
      ctx.closePath();
      ctx.fill();
    }

    // 斗拱挑檐卸力至檐柱轴心传力路径（虚线箭头示意）
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = stressColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(liaoyanP.x, liaoyanP.y + purlinR + 8);
    ctx.lineTo(yanColX, colTopY - 8);
    ctx.lineTo(yanColX, floorY - 22);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(yanColX - 5, floorY - 28);
    ctx.lineTo(yanColX + 5, floorY - 28);
    ctx.lineTo(yanColX, floorY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 11. 严谨古建剖面铭牌标注
    ctx.fillStyle = textMain;
    ctx.font = '600 13px "Noto Serif SC", serif';
    ctx.textAlign = 'left';
    ctx.fillText(`宋式举折剖面 · 举高比 ${pitchRatio.toFixed(2)}（头缝折 1/10 · 次缝折 1/20）`, 24, 30);

    ctx.fillStyle = textMuted;
    ctx.font = '12px "Noto Serif SC", serif';
    ctx.textAlign = 'left';
    ctx.fillText('脊槫', ridgeP.x + 14, ridgeP.y + 4);
    ctx.textAlign = 'center';
    ctx.fillText('上平槫', shangPingP.x, shangPingP.y + 24);
    ctx.fillText('下平槫', xiaPingP.x, xiaPingP.y + 24);
    ctx.fillText('橑檐槫（压于斗拱）', liaoyanP.x + 14, liaoyanP.y + 38);
    ctx.fillText('金柱', jinColX, floorY + 34);
    ctx.fillText('檐柱（轴向卸力枢纽）', yanColX, floorY + 34);

    ctx.fillStyle = textMain;
    ctx.textAlign = 'left';
    ctx.fillText(`出檐 ${eaveSpan.toFixed(1)}m`, eaveEndP.x - 10, eaveEndP.y + 24);
  }
}
