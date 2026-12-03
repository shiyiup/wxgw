/**
 * 程序化篆刻印章绘制器
 * 支持朱文（阳刻）与白文（阴刻），自动按传统由右至左双列排印，并模拟寿山石印面斑驳刀趣
 */

export type SealStyle = 'zhu' | 'bai';

export interface SealOptions {
  text: string;
  style: SealStyle;
  size: number;
  color?: string;
  paperColor?: string;
}

/** 将 1~4 字印文按传统印章格位排布（先右列后左列） */
function layoutSealChars(rawText: string): Array<{ char: string; col: number; row: number; cols: number; rows: number }> {
  const chars = Array.from(rawText.trim().slice(0, 4));
  if (chars.length === 0) {
    return [{ char: '印', col: 0, row: 0, cols: 1, rows: 1 }];
  }
  if (chars.length === 1) {
    return [{ char: chars[0], col: 0, row: 0, cols: 1, rows: 1 }];
  }
  if (chars.length === 2) {
    return [
      { char: chars[0], col: 1, row: 0, cols: 2, rows: 1 },
      { char: chars[1], col: 0, row: 0, cols: 2, rows: 1 },
    ];
  }
  if (chars.length === 3) {
    return [
      { char: chars[0], col: 1, row: 0, cols: 2, rows: 2 },
      { char: chars[1], col: 1, row: 1, cols: 2, rows: 2 },
      { char: chars[2], col: 0, row: 0.5, cols: 2, rows: 2 },
    ];
  }
  return [
    { char: chars[0], col: 1, row: 0, cols: 2, rows: 2 },
    { char: chars[1], col: 1, row: 1, cols: 2, rows: 2 },
    { char: chars[2], col: 0, row: 0, cols: 2, rows: 2 },
    { char: chars[3], col: 0, row: 1, cols: 2, rows: 2 },
  ];
}

/** 确定性伪随机，使相同印文每次盖印的斑驳纹理稳定自然 */
function seededHash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** 在给定 Canvas 上下文指定中心点盖下传统篆刻印章 */
export function drawChineseSeal(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  options: SealOptions
): void {
  const { text, style, size } = options;
  const sealRed = options.color ?? '#a93024';
  const paperBg = options.paperColor ?? '#f3ead5';
  const half = size / 2;
  const radius = Math.max(2, size * 0.06);

  ctx.save();
  ctx.translate(centerX, centerY);
  // 轻微手工盖印偏角（约 -1.2°），增强真实宣纸铃印质感
  ctx.rotate(-0.02);

  // 印泥外廓圆角矩形路径
  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  if (style === 'bai') {
    // 白文印（阴刻）：朱砂实底 + 纸色字
    drawRoundRect(-half, -half, size, size, radius);
    ctx.fillStyle = sealRed;
    ctx.fill();
  } else {
    // 朱文印（阳刻）：朱砂粗边框 + 朱色字
    drawRoundRect(-half, -half, size, size, radius);
    ctx.fillStyle = 'rgba(169, 48, 36, 0.05)';
    ctx.fill();
    ctx.lineWidth = Math.max(2, size * 0.065);
    ctx.strokeStyle = sealRed;
    ctx.stroke();
  }

  // 绘制印文
  const cells = layoutSealChars(text);
  const pad = size * 0.12;
  const inner = size - pad * 2;

  ctx.fillStyle = style === 'bai' ? paperBg : sealRed;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const item of cells) {
    const cellW = inner / item.cols;
    const cellH = inner / item.rows;
    const x = -inner / 2 + cellW * (item.col + 0.5);
    const y = -inner / 2 + cellH * (item.row + 0.5);
    const fontSize = Math.min(cellW * 0.94, cellH * 0.88);
    ctx.font = `700 ${fontSize.toFixed(1)}px "Ma Shan Zheng", "Kaiti SC", "STKaiti", serif`;
    ctx.fillText(item.char, x, y + fontSize * 0.04);
  }

  // 模拟古印石面斑驳残缺与宣纸纤维吃墨飞白
  const seedBase = text.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 19);
  ctx.fillStyle = paperBg;
  const speckles = Math.floor(size * 0.9);
  for (let i = 0; i < speckles; i++) {
    const sx = (seededHash(seedBase + i * 3.1) - 0.5) * size * 0.96;
    const sy = (seededHash(seedBase + i * 7.3) - 0.5) * size * 0.96;
    const sw = 0.8 + seededHash(seedBase + i * 11.7) * (size * 0.032);
    const sh = 0.8 + seededHash(seedBase + i * 17.9) * (size * 0.025);
    ctx.globalAlpha = 0.24 + seededHash(seedBase + i * 23.1) * 0.32;
    ctx.fillRect(sx, sy, sw, sh);
  }

  ctx.restore();
}
