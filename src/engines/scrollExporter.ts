/**
 * 高清手卷装裱与题跋印章合成导出引擎
 * 将实时青绿山水长卷或生宣画案作品装裱为博物馆传统手卷（织锦绫边 + 引首题额 + 竖排题跋 + 篆刻印章）
 */

import { drawChineseSeal, SealStyle } from '../core/seal';

export type ExportSourceMode = 'landscape' | 'studio' | 'blend';
export type SilkBorderTheme = 'antique' | 'celadon' | 'obsidian';

export interface ScrollExportConfig {
  source: ExportSourceMode;
  silk: SilkBorderTheme;
  title: string;
  date: string;
  poem: string;
  author: string;
  sealText: string;
  sealStyle: SealStyle;
}

interface SilkPalette {
  outerSilk: string;
  patternLine: string;
  innerPaper: string;
  inkColor: string;
  subInkColor: string;
  borderGold: string;
  sealRed: string;
}

const SILK_PALETTES: Record<SilkBorderTheme, SilkPalette> = {
  antique: {
    outerSilk: '#dfd2b5',
    patternLine: 'rgba(138, 114, 74, 0.14)',
    innerPaper: '#f5eedc',
    inkColor: '#232b29',
    subInkColor: '#5e655f',
    borderGold: '#b8944f',
    sealRed: '#aa3025',
  },
  celadon: {
    outerSilk: '#cad5cc',
    patternLine: 'rgba(42, 86, 78, 0.13)',
    innerPaper: '#f2f0e4',
    inkColor: '#1e2c2b',
    subInkColor: '#4f625d',
    borderGold: '#988b5a',
    sealRed: '#a82f25',
  },
  obsidian: {
    outerSilk: '#1b242d',
    patternLine: 'rgba(182, 198, 212, 0.08)',
    innerPaper: '#131c25',
    inkColor: '#dfe7ed',
    subInkColor: '#91a4b2',
    borderGold: '#b49860',
    sealRed: '#c54337',
  },
};

/** 切分竖排题跋列，尊重换行符并在每列约 12 字时优雅折行 */
function splitVerticalColumns(text: string, maxCharsPerCol = 12): string[] {
  const cleaned = text.replace(/\r/g, '').trim();
  if (!cleaned) return [];
  const rawLines = cleaned.split(/\n+|[，。；！？、]/).filter((s) => s.trim().length > 0);
  const cols: string[] = [];

  for (const seg of rawLines) {
    const chars = Array.from(seg.trim());
    for (let i = 0; i < chars.length; i += maxCharsPerCol) {
      cols.push(chars.slice(i, i + maxCharsPerCol).join(''));
    }
  }
  return cols.slice(0, 7);
}

/** 渲染单列由上至下的中文竖排文字 */
function drawVerticalColumn(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  stepY: number
): void {
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, startY + i * stepY);
  }
}

/** 将源画布、装裱绫边、引首、竖排题跋与篆印完整合成为一张高清手卷 */
export function renderMountedScroll(
  targetCanvas: HTMLCanvasElement,
  landscapeCanvas: HTMLCanvasElement,
  studioCanvas: HTMLCanvasElement,
  config: ScrollExportConfig
): void {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const W = targetCanvas.width;
  const H = targetCanvas.height;
  const pal = SILK_PALETTES[config.silk];

  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // 1. 织锦外绫底色与宋式菱格锦纹
  ctx.fillStyle = pal.outerSilk;
  ctx.fillRect(0, 0, W, H);

  const cell = Math.max(18, Math.round(W / 64));
  ctx.strokeStyle = pal.patternLine;
  ctx.lineWidth = Math.max(1, W / 1600);
  ctx.beginPath();
  for (let x = -H; x < W + H; x += cell) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.moveTo(x + H, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();

  // 2. 传统手卷天地绫边与三段格局（左题跋 | 中画心 | 右引首）
  const padY = Math.round(H * 0.088);
  const padX = Math.round(W * 0.036);
  const innerH = H - padY * 2;
  const innerW = W - padX * 2;

  const colophonW = Math.round(innerW * 0.2); // 左侧题跋尾纸
  const frontispieceW = Math.round(innerW * 0.13); // 右侧引首题额
  const gapW = Math.round(innerW * 0.012); // 隔水细绫
  const paintingW = innerW - colophonW - frontispieceW - gapW * 2;

  const colophonX = padX;
  const paintingX = colophonX + colophonW + gapW;
  const frontispieceX = paintingX + paintingW + gapW;

  // 3. 铺贴三段古绢纸心底板
  const drawPanelBox = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = pal.innerPaper;
    ctx.fillRect(x, y, w, h);

    // 泥金双层界画装裱边线
    ctx.strokeStyle = pal.borderGold;
    ctx.lineWidth = Math.max(1.5, W / 960);
    ctx.strokeRect(x, y, w, h);

    const inset = Math.max(4, Math.round(W / 320));
    ctx.strokeStyle = pal.patternLine;
    ctx.lineWidth = Math.max(1, W / 1440);
    ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  };

  drawPanelBox(colophonX, padY, colophonW, innerH);
  drawPanelBox(paintingX, padY, paintingW, innerH);
  drawPanelBox(frontispieceX, padY, frontispieceW, innerH);

  // 4. 绘入中央画心（按比例居中裁剪无拉伸）
  const frameInset = Math.max(6, Math.round(W / 240));
  const px = paintingX + frameInset;
  const py = padY + frameInset;
  const pw = paintingW - frameInset * 2;
  const ph = innerH - frameInset * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  const drawCover = (src: HTMLCanvasElement, alpha = 1) => {
    if (src.width === 0 || src.height === 0) return;
    const srcRatio = src.width / src.height;
    const dstRatio = pw / ph;
    let sx = 0;
    let sy = 0;
    let sw = src.width;
    let sh = src.height;

    if (srcRatio > dstRatio) {
      sw = src.height * dstRatio;
      sx = (src.width - sw) / 2;
    } else {
      sh = src.width / dstRatio;
      sy = (src.height - sh) / 2;
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(src, sx, sy, sw, sh, px, py, pw, ph);
  };

  if (config.source === 'landscape') {
    drawCover(landscapeCanvas, 1);
  } else if (config.source === 'studio') {
    ctx.fillStyle = pal.innerPaper;
    ctx.fillRect(px, py, pw, ph);
    drawCover(studioCanvas, 1);
  } else {
    drawCover(landscapeCanvas, 1);
    drawCover(studioCanvas, 0.96);
  }
  ctx.restore();

  // 5. 右侧引首竖排大字题额 + 引首压角印
  const titleChars = Array.from((config.title || '千峰青绿').trim().slice(0, 6));
  const titleCenterX = frontispieceX + frontispieceW * 0.52;
  const titleFontSize = Math.round(Math.min(frontispieceW * 0.44, (innerH * 0.62) / Math.max(2, titleChars.length)));
  const titleStepY = titleFontSize * 1.24;
  const titleStartY = padY + (innerH - titleChars.length * titleStepY) * 0.42 + titleFontSize * 0.55;

  ctx.fillStyle = pal.inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${titleFontSize}px "Ma Shan Zheng", "Kaiti SC", "STKaiti", serif`;
  drawVerticalColumn(ctx, titleChars.join(''), titleCenterX, titleStartY, titleStepY);

  // 引首雅致副记与闲章
  const leadSealSize = Math.round(frontispieceW * 0.26);
  drawChineseSeal(
    ctx,
    frontispieceX + frontispieceW * 0.52,
    padY + innerH - leadSealSize * 1.15,
    {
      text: '造境',
      style: 'zhu',
      size: leadSealSize,
      color: pal.sealRed,
      paperColor: pal.innerPaper,
    }
  );

  // 6. 左侧尾纸竖排题跋（自右向左排布）+ 干支落款 + 自定义篆刻印章
  const cols = splitVerticalColumns(config.poem, 11);
  const poemFontSize = Math.round(Math.min(colophonW * 0.115, innerH * 0.048));
  const poemStepY = poemFontSize * 1.32;
  const colSpacing = poemFontSize * 1.65;

  ctx.fillStyle = pal.inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 ${poemFontSize}px "Noto Serif SC", "Songti SC", "STSong", serif`;

  const rightStartColX = colophonX + colophonW - poemFontSize * 1.55;
  const poemTopY = padY + innerH * 0.13;

  for (let i = 0; i < cols.length; i++) {
    const cx = rightStartColX - i * colSpacing;
    if (cx < colophonX + colophonW * 0.22) break;
    drawVerticalColumn(ctx, cols[i], cx, poemTopY, poemStepY);
  }

  // 落款（干支纪年 + 作者雅号）
  const signFontSize = Math.round(poemFontSize * 0.84);
  const signStepY = signFontSize * 1.28;
  const signX = colophonX + colophonW * 0.21;
  const signText = `${(config.date || '').trim()} ${(config.author || '').trim()}`.trim();
  const signTopY = padY + innerH * 0.24;

  ctx.fillStyle = pal.subInkColor;
  ctx.font = `400 ${signFontSize}px "Noto Serif SC", "Songti SC", serif`;
  drawVerticalColumn(ctx, signText.slice(0, 14), signX, signTopY, signStepY);

  // 落款下方加盖自定义朱文/白文篆印
  const customSealSize = Math.round(colophonW * 0.22);
  const sealY = Math.min(
    padY + innerH - customSealSize * 0.95,
    signTopY + Math.min(signText.length, 14) * signStepY + customSealSize * 0.65
  );
  drawChineseSeal(ctx, signX, sealY, {
    text: config.sealText || '千峰馆印',
    style: config.sealStyle,
    size: customSealSize,
    color: pal.sealRed,
    paperColor: pal.innerPaper,
  });

  // 7. 卷轴左右木质天杆与卷轴微暗影立体感
  const rodW = Math.max(8, Math.round(W * 0.011));
  const rodGradL = ctx.createLinearGradient(0, 0, rodW, 0);
  rodGradL.addColorStop(0, '#402c1b');
  rodGradL.addColorStop(0.5, '#7c5938');
  rodGradL.addColorStop(1, '#312014');
  ctx.fillStyle = rodGradL;
  ctx.fillRect(0, 0, rodW, H);

  const rodGradR = ctx.createLinearGradient(W - rodW, 0, W, 0);
  rodGradR.addColorStop(0, '#312014');
  rodGradR.addColorStop(0.5, '#7c5938');
  rodGradR.addColorStop(1, '#402c1b');
  ctx.fillStyle = rodGradR;
  ctx.fillRect(W - rodW, 0, rodW, H);

  ctx.restore();
}

/** 导出 2880 × 1260 高清 PNG 长卷并自动触发下载 */
export function downloadHighResScroll(
  landscapeCanvas: HTMLCanvasElement,
  studioCanvas: HTMLCanvasElement,
  config: ScrollExportConfig
): void {
  const offscreen = document.createElement('canvas');
  offscreen.width = 2880;
  offscreen.height = 1260;
  renderMountedScroll(offscreen, landscapeCanvas, studioCanvas, config);

  const safeTitle = (config.title || '千峰青绿').replace(/[\\/:*?"<>|]/g, '');
  const link = document.createElement('a');
  link.download = `${safeTitle}-手卷典藏.png`;
  link.href = offscreen.toDataURL('image/png', 1.0);
  link.click();
}
