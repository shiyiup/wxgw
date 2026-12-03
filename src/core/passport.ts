/**
 * 《万象格物 · 游馆印册（集印护照）》与「四象合璧」典藏通关长帖导出模块
 * 串联四座分馆情感体验：每馆完成一次核心造物互动即自动钤盖朱印，集齐四印触发四象合璧彩蛋并可导出 2400×1200 高清长帖
 */

import { foleyAudio } from './foleyAudio';
import { drawChineseSeal } from './seal';
import { showToast } from './toast';
import { PavilionKey } from './transition';

export type StampKey = 'qinglv' | 'sunmao' | 'youming' | 'qinzong';

interface StampMeta {
  key: StampKey;
  seal: string;
  title: string;
  pavilion: string;
  href: string;
  task: string;
  verse: string;
}

const STORAGE_KEY = 'wxgw_passport_stamps_v1';

const STAMP_LIST: StampMeta[] = [
  {
    key: 'qinglv',
    seal: '青绿研色',
    title: '青绿研色印',
    pavilion: '卷壹 · 千峰青绿',
    href: '#/qinglv',
    task: '于矿石研色台研磨古色并传笔入画，或导出青绿手卷',
    verse: '研石成青碧，挥毫起远岚',
  },
  {
    key: 'sunmao',
    seal: '天工合榫',
    title: '天工合榫印',
    pavilion: '卷贰 · 天工榫卯',
    href: '#/sunmao',
    task: '于经典榫卯试装台严丝合缝咬合一套榫卯，或拆解斗拱观榫',
    verse: '不施寸铁钉，斗拱撑飞檐',
  },
  {
    key: 'youming',
    seal: '极渊声呐',
    title: '极渊声呐印',
    pavilion: '卷叁 · 幽溟万米',
    href: '#/youming',
    task: '于深海声呐扫描仪锁定海底奇观，或潜抵万米超深渊带',
    verse: '声波探幽溟，星火浮万米',
  },
  {
    key: 'qinzong',
    seal: '微芒擒纵',
    title: '微芒擒纵印',
    pavilion: '卷肆 · 微芒擒纵',
    href: '#/qinzong',
    task: '切入 0.1× 超慢放细观陀飞轮擒纵咬合，或手动上链储能',
    verse: '毫厘齿相合，游丝守光阴',
  },
];

type PassportState = Partial<Record<StampKey, number>>;

let refreshWidgetFn: (() => void) | null = null;

function loadState(): PassportState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PassportState;
  } catch {
    return {};
  }
}

function saveState(state: PassportState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 忽略隐私模式存储限制
  }
}

function countCollected(state: PassportState): number {
  return STAMP_LIST.filter((s) => Boolean(state[s.key])).length;
}

/** 绽放「四象合璧」全屏流光庆贺环 */
function triggerFourRealmsCelebration(): void {
  const wrap = document.createElement('div');
  wrap.className = 'four-realms-celebration';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="four-realms-ring">
      <span>万象格物 · 四馆集印圆满</span>
      <strong>四象合璧</strong>
      <span>可于左下角游馆印册导出高清典藏长帖</span>
    </div>
  `;
  document.body.appendChild(wrap);
  window.setTimeout(() => wrap.remove(), 2900);
}

/** 点亮指定展馆的游馆朱印（幂等，首次点亮播放古琴铃印声与提示；集齐 4 印触发四象合璧彩蛋） */
export function collectPavilionStamp(key: StampKey): void {
  const state = loadState();
  if (state[key]) return;

  state[key] = Date.now();
  saveState(state);

  const meta = STAMP_LIST.find((s) => s.key === key);
  const total = countCollected(state);
  const isComplete = total === STAMP_LIST.length;

  foleyAudio.playSealStamp(isComplete);
  refreshWidgetFn?.();

  if (isComplete) {
    showToast(`四象合璧！已集齐「${meta?.title ?? ''}」等全部 4 枚典藏馆印`, 3800);
    triggerFourRealmsCelebration();
  } else if (meta) {
    showToast(`游馆印册已钤盖「${meta.title}」（${total} / 4）`, 3000);
  }
}

/** 绘制并下载 2400 × 1200 高清《万象格物 · 四馆典藏通关长帖》PNG */
function exportPassportScroll(ownerName: string): void {
  const state = loadState();
  const collected = countCollected(state);
  const canvas = document.createElement('canvas');
  canvas.width = 2400;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  // 1. 古绢织锦长帖底板
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f4ecd8');
  bg.addColorStop(0.5, '#efe4cb');
  bg.addColorStop(1, '#e6d7b8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 织锦菱格细纹
  ctx.strokeStyle = 'rgba(138, 112, 70, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let x = -H; x < W + H; x += 44) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.moveTo(x + H, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();

  // 双层泥金装裱边框
  const pad = 64;
  ctx.strokeStyle = '#a88444';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(pad + 16, pad + 16, W - (pad + 16) * 2, H - (pad + 16) * 2);

  // 顶部总馆长帖题额
  ctx.fillStyle = '#8b6a32';
  ctx.textAlign = 'center';
  ctx.font = '500 24px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText('万象格物 · 东方造物与自然奇观数字美术馆', W / 2, 152);

  ctx.fillStyle = '#1f2625';
  ctx.font = '600 58px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(
    collected === 4 ? '四象合璧 · 游馆典藏通关长帖' : '万象格物 · 游馆集印纪念长帖',
    W / 2,
    236
  );

  // 中部四座展馆印笺卡片横排
  const cardW = 470;
  const cardH = 540;
  const gap = 46;
  const startX = (W - (cardW * 4 + gap * 3)) / 2;
  const cardY = 310;

  STAMP_LIST.forEach((item, idx) => {
    const x = startX + idx * (cardW + gap);
    const hasStamp = Boolean(state[item.key]);

    ctx.fillStyle = 'rgba(252, 248, 238, 0.85)';
    ctx.fillRect(x, cardY, cardW, cardH);
    ctx.strokeStyle = hasStamp ? '#b28c4a' : 'rgba(120, 108, 88, 0.28)';
    ctx.lineWidth = hasStamp ? 2.2 : 1.2;
    ctx.strokeRect(x, cardY, cardW, cardH);

    // 展馆名称与诗铭
    ctx.fillStyle = '#8b6a32';
    ctx.textAlign = 'center';
    ctx.font = '500 22px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(item.pavilion, x + cardW / 2, cardY + 68);

    ctx.fillStyle = '#252d2b';
    ctx.font = '600 32px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(item.title, x + cardW / 2, cardY + 124);

    ctx.fillStyle = '#5f6762';
    ctx.font = '400 22px "Noto Serif SC", "Songti SC", serif';
    ctx.fillText(item.verse, x + cardW / 2, cardY + 178);

    // 钤盖程序化篆刻朱印（未集印则绘浅灰虚线待印框）
    const sealCenterX = x + cardW / 2;
    const sealCenterY = cardY + 340;
    if (hasStamp) {
      drawChineseSeal(ctx, sealCenterX, sealCenterY, {
        text: item.seal,
        style: idx % 2 === 0 ? 'zhu' : 'bai',
        size: 164,
        color: '#a82f24',
        paperColor: '#fcf8ee',
      });
      ctx.fillStyle = '#a82f24';
      ctx.font = '500 20px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('已 钤 印 典 藏', sealCenterX, cardY + 485);
    } else {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = 'rgba(130, 120, 104, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sealCenterX - 74, sealCenterY - 74, 148, 148);
      ctx.restore();
      ctx.fillStyle = '#8e8677';
      ctx.font = '400 20px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText('待 游 馆 钤 印', sealCenterX, cardY + 485);
    }
  });

  // 底部落款与四象合璧特别大印
  const footY = 985;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#2c3432';
  ctx.font = '500 28px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(`观展雅士：${ownerName || '游馆雅客'}`, startX, footY);

  ctx.fillStyle = '#686e67';
  ctx.font = '400 22px "Noto Serif SC", "Songti SC", serif';
  const today = new Date();
  const dateStr = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日`;
  ctx.fillText(`集印进度：${collected} / 4 馆   ·   签发日期：${dateStr}`, startX, footY + 46);

  if (collected === 4) {
    drawChineseSeal(ctx, W - startX - 70, footY + 12, {
      text: '四象合璧',
      style: 'bai',
      size: 124,
      color: '#a82f24',
      paperColor: '#efe4cb',
    });
  } else {
    drawChineseSeal(ctx, W - startX - 64, footY + 12, {
      text: '万象格物',
      style: 'zhu',
      size: 110,
      color: '#a82f24',
      paperColor: '#efe4cb',
    });
  }

  const link = document.createElement('a');
  link.download = `万象格物-游馆典藏长帖-${collected}印.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
  showToast('高清《万象格物 · 游馆典藏长帖》（2400×1200）已导出下载');
}

let activePavilionKey: PavilionKey = 'hub';

/** 初始化或更新全站左下角随行停靠坞（分馆返回总馆入口 + 游馆印册徽章）、印册弹窗与总馆卡片角标 */
export function initPassportWidget(currentKey: PavilionKey): void {
  activePavilionKey = currentKey;

  const existingBack = document.getElementById('corner-home-fab');
  if (document.getElementById('passport-fab')) {
    if (existingBack) {
      existingBack.hidden = currentKey === 'hub';
    }
    refreshWidgetFn?.();
    return;
  }

  const dock = document.createElement('div');
  dock.id = 'corner-dock';
  dock.className = 'corner-dock';

  // 分馆页面在游馆印册正上方常驻「返回总馆」胶囊，点击通过哈希路由 #/ 归返总馆
  const backLink = document.createElement('a');
  backLink.id = 'corner-home-fab';
  backLink.className = 'corner-home-fab';
  backLink.href = '#/';
  backLink.title = '返回万象格物数字互动艺术总馆';
  backLink.hidden = currentKey === 'hub';
  backLink.innerHTML = `
    <span class="corner-home-arrow" aria-hidden="true">←</span>
    <span>返回总馆</span>
  `;
  dock.appendChild(backLink);

  const fab = document.createElement('button');
  fab.id = 'passport-fab';
  fab.type = 'button';
  fab.className = 'passport-fab';
  fab.title = '查看万象格物四馆游馆印册';
  fab.innerHTML = `
    <span class="passport-fab-seal">印</span>
    <span>游馆印册</span>
    <span class="passport-fab-count" id="passport-fab-count">0 / 4</span>
  `;
  dock.appendChild(fab);
  document.body.appendChild(dock);

  const backdrop = document.createElement('div');
  backdrop.id = 'passport-modal-backdrop';
  backdrop.className = 'passport-modal-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.innerHTML = `
    <div class="passport-modal">
      <div class="passport-head">
        <div>
          <span class="passport-eyebrow">万象格物 · 四馆观展印册</span>
          <h2 id="passport-modal-title">四象游馆集印进度（0 / 4）</h2>
        </div>
        <button type="button" class="passport-close" id="passport-close-btn" aria-label="关闭印册">✕</button>
      </div>
      <div class="passport-grid" id="passport-grid"></div>
      <div class="passport-footer">
        <label class="passport-owner-wrap">
          <span>藏家署名</span>
          <input type="text" class="passport-owner-input" id="passport-owner-input" maxlength="10" value="格物雅客" />
        </label>
        <div class="passport-actions">
          <button type="button" class="passport-btn" id="passport-reset-btn">重拭印册</button>
          <button type="button" class="passport-btn passport-btn--gold" id="passport-export-btn">导出典藏长帖（PNG）</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const countEl = fab.querySelector('#passport-fab-count');
  const titleEl = backdrop.querySelector('#passport-modal-title');
  const gridEl = backdrop.querySelector('#passport-grid');
  const ownerInput = backdrop.querySelector<HTMLInputElement>('#passport-owner-input');

  const renderAll = () => {
    const state = loadState();
    const total = countCollected(state);
    if (countEl) countEl.textContent = `${total} / 4`;
    fab.classList.toggle('is-complete', total === 4);
    if (titleEl) {
      titleEl.textContent =
        total === 4 ? '四象合璧 · 四馆典藏朱印已集齐！' : `四象游馆集印进度（${total} / 4）`;
    }

    if (gridEl) {
      gridEl.innerHTML = '';
      for (const item of STAMP_LIST) {
        const done = Boolean(state[item.key]);
        const card = document.createElement('div');
        card.className = `passport-card${done ? ' is-collected' : ''}`;
        const linkHtml =
          activePavilionKey !== item.key
            ? `<a href="${item.href}" class="passport-card-link">前往${item.pavilion.split(' · ')[1]} →</a>`
            : '';
        card.innerHTML = `
          <div class="passport-seal-box">${done ? item.seal : '待印'}</div>
          <div class="passport-card-info">
            <strong>${item.title} ${done ? '· 已钤印' : ''}</strong>
            <p>${done ? item.verse : item.task}</p>
            ${linkHtml}
          </div>
        `;
        gridEl.appendChild(card);
      }
    }

    // 若在总馆首页，为已集印的展馆画匣自动加挂朱砂「已钤印」徽标
    if (activePavilionKey === 'hub') {
      document.querySelectorAll<HTMLElement>('[data-pavilion]').forEach((card) => {
        const key = card.dataset.pavilion as StampKey;
        const stage = card.querySelector('.card-stage');
        if (!stage) return;
        const existing = stage.querySelector('.hub-stamp-pill');
        if (state[key]) {
          if (!existing) {
            const pill = document.createElement('span');
            pill.className = 'hub-stamp-pill';
            pill.textContent = '✓ 已钤馆印';
            stage.appendChild(pill);
          }
        } else if (existing) {
          existing.remove();
        }
      });
    }
  };

  refreshWidgetFn = renderAll;
  renderAll();

  const open = () => {
    renderAll();
    backdrop.hidden = false;
  };
  const close = () => {
    backdrop.hidden = true;
  };

  fab.addEventListener('click', open);
  backdrop.querySelector('#passport-close-btn')?.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
    if ((e.target as HTMLElement | null)?.closest('.passport-card-link')) {
      close();
    }
  });

  backdrop.querySelector('#passport-export-btn')?.addEventListener('click', () => {
    exportPassportScroll(ownerInput?.value || '格物雅客');
  });

  backdrop.querySelector('#passport-reset-btn')?.addEventListener('click', () => {
    saveState({});
    renderAll();
    showToast('游馆印册已重拭，欢迎重新漫游集印');
  });
}
