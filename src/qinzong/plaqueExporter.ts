/**
 * 带独立限量编号的高清机芯铭牌导出引擎（2400 × 1500 PNG）
 * 统一采用 2400×1500 逻辑坐标系等比缩放渲染，保证预览图与下载成品 100% 所见即所得且零文字溢出
 */

export type PlaqueStyle = 'obsidian' | 'blueprint';

export interface PlaqueConfig {
  style: PlaqueStyle;
  serial: string;
  owner: string;
  motto: string;
  vph: number;
  powerHours: number;
}

const LOGICAL_W = 2400;
const LOGICAL_H = 1500;

/** 按最大宽度自适应字号绘制单行文字，确保绝不超出右侧安全边界 */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  baseSize: number,
  weight: number,
  fontFamily: string
): void {
  let fontSize = baseSize;
  ctx.font = `${weight} ${fontSize}px ${fontFamily}`;
  const measured = ctx.measureText(text).width;
  if (measured > maxWidth && measured > 0) {
    fontSize = Math.max(18, Math.floor((fontSize * maxWidth) / measured));
    ctx.font = `${weight} ${fontSize}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y);
}

/** 基于实际像素宽度逐字精确折行，兼容中英文混排与手动换行，避免溢出右侧与底部边框 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const chars = Array.from(para);
    if (chars.length === 0) continue;

    let current = '';
    for (const ch of chars) {
      const candidate = current + ch;
      if (ctx.measureText(candidate).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = candidate;
      }
    }
    if (lines.length >= maxLines) break;
    if (current) lines.push(current);
  }

  // 若原始文本超出最大行数，对末行做省略号收敛处理
  const joinedLen = lines.join('').length;
  const rawLen = text.replace(/\r?\n/g, '').length;
  if (lines.length === maxLines && joinedLen < rawLen) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }

  return lines;
}

/** 绘制拉丝黑曜石/制表蓝图底板、双线金属边框与四角烤蓝螺丝 */
function drawPlaqueFrame(
  ctx: CanvasRenderingContext2D,
  isBp: boolean,
  accent: string
): void {
  const bg = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
  if (isBp) {
    bg.addColorStop(0, '#0a213b');
    bg.addColorStop(1, '#061526');
  } else {
    bg.addColorStop(0, '#161821');
    bg.addColorStop(0.5, '#0c0e14');
    bg.addColorStop(1, '#191612');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // 日内瓦条纹微光泽底纹
  ctx.strokeStyle = isBp ? 'rgba(116, 201, 255, 0.06)' : 'rgba(215, 173, 104, 0.045)';
  ctx.lineWidth = 4;
  for (let x = 0; x < LOGICAL_W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_H);
    ctx.stroke();
  }

  // 双线铭牌边框
  const outerPad = 96;
  const innerPad = 122;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(outerPad, outerPad, LOGICAL_W - outerPad * 2, LOGICAL_H - outerPad * 2);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(innerPad, innerPad, LOGICAL_W - innerPad * 2, LOGICAL_H - innerPad * 2);

  // 四角烤蓝钢一字固定螺丝
  const screwOffset = innerPad + 42;
  const corners: Array<[number, number]> = [
    [screwOffset, screwOffset],
    [LOGICAL_W - screwOffset, screwOffset],
    [screwOffset, LOGICAL_H - screwOffset],
    [LOGICAL_W - screwOffset, LOGICAL_H - screwOffset],
  ];
  for (const [sx, sy] of corners) {
    ctx.fillStyle = isBp ? '#74c9ff' : '#2a6cd0';
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isBp ? 'rgba(234, 245, 255, 0.55)' : 'rgba(182, 212, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = '#090c12';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 11, sy - 6);
    ctx.lineTo(sx + 11, sy + 6);
    ctx.stroke();
  }
}

export function renderCaliberPlaque(
  target: HTMLCanvasElement,
  caliberCanvas: HTMLCanvasElement,
  config: PlaqueConfig
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;

  const isBp = config.style === 'blueprint';
  const accent = isBp ? '#74c9ff' : '#d8b06a';
  const textMain = isBp ? '#eaf5ff' : '#f5f0e6';
  const textSub = isBp ? '#96c2e8' : '#b8b0a0';
  const dividerColor = isBp ? 'rgba(116, 201, 255, 0.22)' : 'rgba(216, 176, 106, 0.22)';
  const serifFont = '"Noto Serif SC", "Songti SC", serif';

  ctx.save();
  // 统一映射至 2400×1500 逻辑坐标系，保证预览与导出比例完全一致
  ctx.scale(target.width / LOGICAL_W, target.height / LOGICAL_H);

  // 1. 底板、双线边框与烤蓝螺丝
  drawPlaqueFrame(ctx, isBp, accent);

  // 2. 左侧：圆形高定机芯实拍视窗（垂直居中于 300 ~ 1200）
  const discR = 450;
  const discX = 680;
  const discY = 750;

  ctx.save();
  ctx.beginPath();
  ctx.arc(discX, discY, discR, 0, Math.PI * 2);
  ctx.clip();
  const cropSide = Math.min(caliberCanvas.width, caliberCanvas.height) * 0.88;
  const sx = Math.max(0, caliberCanvas.width * 0.62 - cropSide * 0.5);
  const sy = (caliberCanvas.height - cropSide) * 0.5;
  ctx.drawImage(
    caliberCanvas,
    sx,
    sy,
    cropSide,
    cropSide,
    discX - discR,
    discY - discR,
    discR * 2,
    discR * 2
  );
  ctx.restore();

  // 双圈金属表圈描边
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(discX, discY, discR + 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(discX, discY, discR + 22, 0, Math.PI * 2);
  ctx.stroke();

  // 3. 右侧：严格限定在安全边界内的机芯档案与铭刻排版（垂直范围 295 ~ 1200）
  const rx = 1235;
  const rightSafe = 2180;
  const maxW = rightSafe - rx; // 945px 安全内容宽，距右内框留足 98px 呼吸边距

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 眉标
  ctx.fillStyle = accent;
  drawFittedText(
    ctx,
    '微芒擒纵 · 精密机械与时间造物馆 · 高定典藏铭牌',
    rx,
    322,
    maxW,
    28,
    600,
    serifFont
  );

  // 主标题（实测自适应，绝不冲出右侧边框）
  ctx.fillStyle = textMain;
  drawFittedText(ctx, 'CAL. WM-01 飞行陀飞轮', rx, 416, maxW, 72, 600, serifFont);

  // 独立限量编号徽章（宽度随文字自适应，严格不超 maxW）
  const badgeY = 468;
  const badgeH = 92;
  const serialText = `独立编号  ${config.serial.trim() || 'No. 018 / 100'}`;
  let badgeFontSize = 36;
  ctx.font = `600 ${badgeFontSize}px "Noto Serif SC", monospace`;
  let serialW = ctx.measureText(serialText).width;
  const maxBadgeTextW = maxW - 72;
  if (serialW > maxBadgeTextW) {
    badgeFontSize = Math.max(22, Math.floor((badgeFontSize * maxBadgeTextW) / serialW));
    ctx.font = `600 ${badgeFontSize}px "Noto Serif SC", monospace`;
    serialW = ctx.measureText(serialText).width;
  }
  const badgeW = Math.min(maxW, Math.max(540, Math.ceil(serialW + 72)));

  ctx.fillStyle = isBp ? 'rgba(116, 201, 255, 0.14)' : 'rgba(216, 176, 106, 0.14)';
  ctx.fillRect(rx, badgeY, badgeW, badgeH);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(rx, badgeY, badgeW, badgeH);

  ctx.fillStyle = accent;
  ctx.textBaseline = 'middle';
  ctx.fillText(serialText, rx + 36, badgeY + badgeH / 2 + 2);
  ctx.textBaseline = 'alphabetic';

  // 精致水平分割线（上）
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, 614);
  ctx.lineTo(rightSafe, 614);
  ctx.stroke();

  // 精密参数栏
  const specY = 678;
  const specLineGap = 64;
  const specs = [
    `擒纵振频：${config.vph.toLocaleString()} vph（${(config.vph / 7200).toFixed(1)} Hz 瑞士杠杆擒纵）`,
    `动力储存：${config.powerHours.toFixed(1)} / 72.0 小时单发条盒`,
    `宝石轴承：33 颗合成鸽血红宝石 · 烤蓝钢游丝`,
    `专属藏家：${config.owner.trim() || '微芒藏家珍藏'}`,
  ];
  ctx.fillStyle = textSub;
  specs.forEach((line, idx) => {
    drawFittedText(ctx, line, rx, specY + idx * specLineGap, maxW, 31, 400, serifFont);
  });

  // 精致水平分割线（下）
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rx, 926);
  ctx.lineTo(rightSafe, 926);
  ctx.stroke();

  // 底部制表铭文（严格按像素宽度精确折行，最多 3 行，稳收于左圆底线 1200 内）
  const mottoLabelY = 992;
  ctx.fillStyle = accent;
  ctx.font = `600 28px ${serifFont}`;
  ctx.fillText('【 制表铭文 】', rx, mottoLabelY);

  ctx.fillStyle = textMain;
  const bodySize = 31;
  ctx.font = `400 ${bodySize}px ${serifFont}`;
  const mottoLines = wrapTextLines(ctx, config.motto.trim(), maxW, 3);
  let ly = mottoLabelY + 56;
  for (const line of mottoLines) {
    ctx.fillText(line, rx, ly);
    ly += 52;
  }

  ctx.restore();
}

export function downloadPlaquePng(
  caliberCanvas: HTMLCanvasElement,
  config: PlaqueConfig
): void {
  const off = document.createElement('canvas');
  off.width = LOGICAL_W;
  off.height = LOGICAL_H;
  renderCaliberPlaque(off, caliberCanvas, config);

  const safeSerial = (config.serial || 'No-018').replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '');
  const link = document.createElement('a');
  link.download = `微芒擒纵-机芯铭牌-${safeSerial}.png`;
  link.href = off.toDataURL('image/png', 1.0);
  link.click();
}
