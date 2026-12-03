/**
 * 《营造法式》高清古建蓝图合成导出引擎（2480 × 1754）
 */

import { drawChineseSeal } from '../core/seal';

export type BlueprintStyle = 'song' | 'cyan' | 'gold';

export interface BlueprintConfig {
  style: BlueprintStyle;
  title: string;
  note: string;
  author: string;
  sealText: string;
  explodePct: number;
}

const BP_THEMES: Record<
  BlueprintStyle,
  { bg: string; grid: string; ink: string; sub: string; accent: string; seal: string }
> = {
  song: {
    bg: '#f5efe0',
    grid: 'rgba(34, 48, 48, 0.08)',
    ink: '#1d2424',
    sub: '#57605c',
    accent: '#a73024',
    seal: '#a73024',
  },
  cyan: {
    bg: '#0e2c44',
    grid: 'rgba(130, 206, 245, 0.14)',
    ink: '#e7f4fc',
    sub: '#95c2db',
    accent: '#6ed0f0',
    seal: '#d64c3e',
  },
  gold: {
    bg: '#15100d',
    grid: 'rgba(218, 166, 94, 0.1)',
    ink: '#f4e8d4',
    sub: '#bfa788',
    accent: '#dfa458',
    seal: '#c54337',
  },
};

export function renderBlueprint(
  target: HTMLCanvasElement,
  dougongCanvas: HTMLCanvasElement,
  config: BlueprintConfig
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;

  const W = target.width;
  const H = target.height;
  const pal = BP_THEMES[config.style];

  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  // 营造经纬坐标细格
  const step = Math.round(W / 32);
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = Math.max(1, W / 1800);
  ctx.beginPath();
  for (let x = 0; x < W; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 0; y < H; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // 双层工程图框
  const pad = Math.round(W * 0.036);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = Math.max(2, W / 700);
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.lineWidth = Math.max(1, W / 1400);
  ctx.strokeRect(pad + 10, pad + 10, W - (pad + 10) * 2, H - (pad + 10) * 2);

  // 顶部图名栏
  const headerH = Math.round(H * 0.12);
  ctx.beginPath();
  ctx.moveTo(pad + 10, pad + headerH);
  ctx.lineTo(W - pad - 10, pad + headerH);
  ctx.stroke();

  ctx.fillStyle = pal.ink;
  ctx.font = `600 ${Math.round(W * 0.028)}px "Noto Serif SC", serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(config.title || '五铺作双抄单下昂斗拱营造图', pad + 34, pad + headerH * 0.54);

  ctx.fillStyle = pal.sub;
  ctx.font = `400 ${Math.round(W * 0.013)}px "Noto Serif SC", serif`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `制式：宋《营造法式》大木作 · 当前拆解度 ${config.explodePct}%`,
    W - pad - 34,
    pad + headerH * 0.54
  );

  // 中央主图区：绘入当前三维斗拱视角
  const viewX = pad + 30;
  const viewY = pad + headerH + 24;
  const viewW = Math.round((W - pad * 2) * 0.68);
  const viewH = H - pad * 2 - headerH - 54;

  ctx.save();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = Math.max(1, W / 1200);
  ctx.strokeRect(viewX, viewY, viewW, viewH);
  ctx.beginPath();
  ctx.rect(viewX + 2, viewY + 2, viewW - 4, viewH - 4);
  ctx.clip();

  const srcR = dougongCanvas.width / Math.max(1, dougongCanvas.height);
  const dstR = viewW / viewH;
  let sx = 0;
  let sy = 0;
  let sw = dougongCanvas.width;
  let sh = dougongCanvas.height;
  if (srcR > dstR) {
    sw = dougongCanvas.height * dstR;
    sx = (dougongCanvas.width - sw) / 2;
  } else {
    sh = dougongCanvas.width / dstR;
    sy = (dougongCanvas.height - sh) / 2;
  }
  ctx.drawImage(dougongCanvas, sx, sy, sw, sh, viewX, viewY, viewW, viewH);
  ctx.restore();

  // 右侧营造规制信息栏与匠师印记
  const infoX = viewX + viewW + 26;
  const infoW = W - pad - 30 - infoX;

  ctx.strokeStyle = pal.sub;
  ctx.strokeRect(infoX, viewY, infoW, viewH);

  ctx.fillStyle = pal.accent;
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(W * 0.016)}px "Noto Serif SC", serif`;
  ctx.fillText('【 营造规制要旨 】', infoX + 22, viewY + 42);

  // 自动换行绘制批注
  ctx.fillStyle = pal.ink;
  const bodySize = Math.round(W * 0.0135);
  ctx.font = `400 ${bodySize}px "Noto Serif SC", serif`;
  const chars = Array.from(config.note || '');
  const maxPerLine = Math.max(10, Math.floor((infoW - 44) / bodySize));
  let lineY = viewY + 86;
  for (let i = 0; i < chars.length; i += maxPerLine) {
    ctx.fillText(chars.slice(i, i + maxPerLine).join(''), infoX + 22, lineY);
    lineY += bodySize * 1.65;
  }

  // 构件清单
  const listY = viewY + viewH * 0.48;
  ctx.fillStyle = pal.accent;
  ctx.font = `600 ${Math.round(W * 0.015)}px "Noto Serif SC", serif`;
  ctx.fillText('【 十一重木构明细 】', infoX + 22, listY);

  const specs = [
    '一 · 楠木柱头（承重基柱）',
    '二 · 栌斗坐斗（十字受枢）',
    '三 · 泥道拱 / 头跳华拱',
    '四 · 前后交互斗 / 左右散斗',
    '五 · 横向慢拱 / 斜挑下昂',
    '六 · 撩檐枋与齐心斗',
  ];
  ctx.fillStyle = pal.sub;
  ctx.font = `400 ${Math.round(W * 0.012)}px "Noto Serif SC", serif`;
  specs.forEach((line, idx) => {
    ctx.fillText(line, infoX + 22, listY + 38 + idx * (bodySize * 1.45));
  });

  // 底部匠师落款 + 篆刻印章
  const signY = viewY + viewH - 72;
  ctx.fillStyle = pal.ink;
  ctx.font = `500 ${Math.round(W * 0.015)}px "Noto Serif SC", serif`;
  ctx.fillText(`落款：${config.author || '天工匠作监制'}`, infoX + 22, signY);

  drawChineseSeal(ctx, infoX + infoW - 64, signY - 6, {
    text: config.sealText || '天工营造',
    style: 'zhu',
    size: Math.round(W * 0.044),
    color: pal.seal,
    paperColor: pal.bg,
  });

  ctx.restore();
}

export function downloadBlueprintPng(
  dougongCanvas: HTMLCanvasElement,
  config: BlueprintConfig
): void {
  const off = document.createElement('canvas');
  off.width = 2480;
  off.height = 1754;
  renderBlueprint(off, dougongCanvas, config);

  const link = document.createElement('a');
  link.download = `${(config.title || '天工榫卯蓝图').replace(/[\\/:*?"<>|]/g, '')}.png`;
  link.href = off.toDataURL('image/png', 1.0);
  link.click();
}
