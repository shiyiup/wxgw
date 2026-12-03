/**
 * 高清深潜科考日志导出引擎（2400 × 1500 PNG）
 */

export interface DiveLogConfig {
  vessel: string;
  pilot: string;
  note: string;
  maxDepth: number;
  discoveredCount: number;
}

export function renderDiveLog(
  target: HTMLCanvasElement,
  abyssCanvas: HTMLCanvasElement,
  sonarCanvas: HTMLCanvasElement,
  config: DiveLogConfig
): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const W = target.width;
  const H = target.height;

  ctx.save();
  // 深海科考报告底板
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#072236');
  bg.addColorStop(0.55, '#04121f');
  bg.addColorStop(1, '#02070d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const pad = Math.round(W * 0.038);
  ctx.strokeStyle = 'rgba(56, 214, 224, 0.45)';
  ctx.lineWidth = Math.max(2, W / 800);
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // 顶部科考档案眉题
  ctx.fillStyle = '#38d6e0';
  ctx.font = `600 ${Math.round(W * 0.014)}px "Noto Serif SC", serif`;
  ctx.fillText('幽溟万米 · 深海极渊与发光生物馆 · 潜航科考档案', pad + 32, pad + 44);

  ctx.fillStyle = '#ecf9ff';
  ctx.font = `600 ${Math.round(W * 0.028)}px "Noto Serif SC", serif`;
  ctx.fillText(`${config.vessel || '幽溟号 · DSV-11000'} 深潜日志`, pad + 32, pad + 98);

  const pressureMpa = (0.1 + config.maxDepth * 0.01).toFixed(1);
  ctx.fillStyle = '#8ecae0';
  ctx.font = `400 ${Math.round(W * 0.014)}px "Noto Serif SC", serif`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `记录最大深界：${config.maxDepth.toLocaleString()} 米  |  极限水压：${pressureMpa} MPa  |  声呐地标：${config.discoveredCount}/5`,
    W - pad - 32,
    pad + 96
  );

  // 左侧主舷窗实景影像 + 右侧声呐地形剖面
  const contentY = pad + 132;
  const contentH = H - contentY - pad - 180;
  const leftW = Math.round((W - pad * 2 - 90) * 0.54);
  const rightW = W - pad * 2 - 90 - leftW;

  const drawFrame = (src: HTMLCanvasElement, x: number, y: number, w: number, h: number, label: string) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 214, 224, 0.35)';
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();
    ctx.drawImage(src, 0, 0, src.width, src.height, x, y, w, h);
    ctx.restore();

    ctx.fillStyle = 'rgba(3, 14, 24, 0.78)';
    ctx.fillRect(x + 12, y + h - 38, 220, 28);
    ctx.fillStyle = '#8deef5';
    ctx.textAlign = 'left';
    ctx.font = `400 ${Math.round(W * 0.011)}px "Noto Serif SC", serif`;
    ctx.fillText(label, x + 22, y + h - 19);
  };

  drawFrame(abyssCanvas, pad + 32, contentY, leftW, contentH, '舷窗观测：发光水母与丁达尔光束');
  drawFrame(sonarCanvas, pad + 58 + leftW, contentY, rightW, contentH, '多波束声呐：海沟地标与地形剖面');

  // 底部科考手记与签章区
  const noteY = contentY + contentH + 28;
  ctx.fillStyle = 'rgba(5, 22, 36, 0.85)';
  ctx.fillRect(pad + 32, noteY, W - pad * 2 - 64, 132);
  ctx.strokeStyle = 'rgba(56, 214, 224, 0.25)';
  ctx.strokeRect(pad + 32, noteY, W - pad * 2 - 64, 132);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#38d6e0';
  ctx.font = `600 ${Math.round(W * 0.013)}px "Noto Serif SC", serif`;
  ctx.fillText('【 潜航员科考手记 】', pad + 54, noteY + 38);

  ctx.fillStyle = '#e5f5fc';
  ctx.font = `400 ${Math.round(W * 0.0135)}px "Noto Serif SC", serif`;
  ctx.fillText((config.note || '').slice(0, 56), pad + 54, noteY + 78);

  ctx.fillStyle = '#89bdd4';
  ctx.font = `400 ${Math.round(W * 0.012)}px "Noto Serif SC", serif`;
  ctx.fillText(`主潜航员署名：${config.pilot || '深海观测员'}   ·   签发机构：幽溟万米深海极渊馆`, pad + 54, noteY + 112);

  // 右下角极渊科考圆章
  const sealX = W - pad - 108;
  const sealY = noteY + 66;
  const sealR = 46;
  ctx.strokeStyle = '#38d6e0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sealX, sealY, sealR - 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#38d6e0';
  ctx.font = `600 ${Math.round(W * 0.011)}px "Noto Serif SC", serif`;
  ctx.fillText('万米极渊', sealX, sealY - 4);
  ctx.fillText('认证存档', sealX, sealY + 16);

  ctx.restore();
}

export function downloadDiveLogPng(
  abyssCanvas: HTMLCanvasElement,
  sonarCanvas: HTMLCanvasElement,
  config: DiveLogConfig
): void {
  const off = document.createElement('canvas');
  off.width = 2400;
  off.height = 1500;
  renderDiveLog(off, abyssCanvas, sonarCanvas, config);

  const link = document.createElement('a');
  link.download = `幽溟万米-潜航科考日志-${config.maxDepth}m.png`;
  link.href = off.toDataURL('image/png', 1.0);
  link.click();
}
