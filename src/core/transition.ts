/**
 * 单页哈希路由 · 跨馆柔和渐进式启幕转场帷幕控制器
 * 所有主题配色由 transition.css 的 [data-curtain-theme] 静态驱动，
 * 图标由 pavilionLogos.ts 纯矢量 SVG 驱动，零闪烁、零串色
 */

import { PAVILION_LOGO_SVG } from './pavilionLogos';

export type PavilionKey = 'hub' | 'qinglv' | 'sunmao' | 'youming' | 'qinzong';

export interface PavilionCurtainMeta {
  vol: string;
  title: string;
  poem: string;
  bg: string;
  pageTitle: string;
  initialTheme: string;
  pageBg: string;
}

export const PAVILION_META: Record<PavilionKey, PavilionCurtainMeta> = {
  hub: {
    vol: '归返总展厅',
    title: '万象格物',
    poem: '正在归返数字互动艺术总馆 · 预展四境气象…',
    bg: '#080c12',
    pageTitle: '万象格物 · 数字互动艺术总馆',
    initialTheme: '',
    pageBg: '#080c12',
  },
  qinglv: {
    vol: '卷壹 · 动态丹青与山水造境馆',
    title: '千峰青绿',
    poem: '正在铺展北宋青绿分形长卷 · 研石调色…',
    bg: '#162728',
    pageTitle: '千峰青绿 · 动态丹青与山水造境馆',
    initialTheme: 'qinglv',
    pageBg: '#f2ead8',
  },
  sunmao: {
    vol: '卷贰 · 东方古建营造交互馆',
    title: '天工榫卯',
    poem: '正在构筑宋式五铺作三维斗拱 · 校榫合卯…',
    bg: '#16100c',
    pageTitle: '天工榫卯 · 东方古建营造交互馆',
    initialTheme: 'zhuying',
    pageBg: '#150f0c',
  },
  youming: {
    vol: '卷叁 · 深海极渊与发光生物馆',
    title: '幽溟万米',
    poem: '深潜耐压舱充压就绪 · 正在校准万米声呐…',
    bg: '#04121f',
    pageTitle: '幽溟万米 · 深海极渊与发光生物馆',
    initialTheme: 'dive',
    pageBg: '#020810',
  },
  qinzong: {
    vol: '卷肆 · 精密机械与时间造物馆',
    title: '微芒擒纵',
    poem: '正在上紧主发条 · 校准飞行陀飞轮振频…',
    bg: '#0a0b0f',
    pageTitle: '微芒擒纵 · 精密机械与时间造物馆',
    initialTheme: 'obsidian',
    pageBg: '#0a0b0f',
  },
};

function applyCurtainMeta(curtain: HTMLElement, key: PavilionKey): void {
  const m = PAVILION_META[key];
  curtain.setAttribute('data-curtain-theme', key);
  const sealEl = curtain.querySelector('.curtain-seal');
  const volEl = curtain.querySelector('.curtain-vol');
  const titleEl = curtain.querySelector('.curtain-title');
  const poemEl = curtain.querySelector('.curtain-poem');
  if (sealEl) sealEl.innerHTML = PAVILION_LOGO_SVG[key];
  if (volEl) volEl.textContent = m.vol;
  if (titleEl) titleEl.textContent = m.title;
  if (poemEl) poemEl.textContent = m.poem;
}

/** 立刻更新并拉起启幕转场帷幕，支持首次零帧显影或平滑切馆落幕 */
export function showCurtain(key: PavilionKey, immediate = false): void {
  const curtain = document.getElementById('pavilion-curtain');
  if (!curtain) return;

  applyCurtainMeta(curtain, key);
  const bar = curtain.querySelector<HTMLElement>('.curtain-progress-bar');

  if (immediate) {
    document.documentElement.setAttribute('data-curtain-entering', '1');
    curtain.classList.add('is-visible');
    if (bar) {
      bar.style.transition = 'none';
      bar.style.width = '58%';
      void bar.offsetWidth;
      bar.style.transition = '';
    }
    return;
  }

  document.documentElement.removeAttribute('data-curtain-entering');
  if (bar) {
    bar.style.transition = 'none';
    bar.style.width = '10%';
    void bar.offsetWidth;
    bar.style.transition = '';
  }
  curtain.classList.add('is-visible');
  requestAnimationFrame(() => {
    if (bar) bar.style.width = '68%';
  });
}

/** 推进流光进度丝线并柔缓揭开启幕帷幕 */
export function revealCurtain(): void {
  const curtain = document.getElementById('pavilion-curtain');
  if (!curtain) return;

  const bar = curtain.querySelector<HTMLElement>('.curtain-progress-bar');
  if (bar) {
    bar.style.width = '100%';
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.documentElement.removeAttribute('data-curtain-entering');
      document.documentElement.style.removeProperty('--curtain-entering-bg');
      curtain.classList.remove('is-visible');
    });
  });
}
