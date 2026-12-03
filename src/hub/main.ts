/**
 * 《万象格物 · 数字互动艺术总馆》模块入口（哈希路由 #/）
 */

import type { PavilionModule } from '../core/router';
import hubCss from './hub.css?inline';
import hubHtml from './hub.view.html?raw';
import { HubAmbientEngine, PavilionId, startCardPreviews } from './hubCanvas';

const MOOD_LABELS: Record<PavilionId, string> = {
  idle: '四境齐开 · 轻触画匣预观气象',
  qinglv: '预观卷壹：《千峰青绿》— 实时分形青绿山水与研色画案',
  sunmao: '预观卷贰：《天工榫卯》— 三维斗拱拆解与东方木构力学',
  youming: '预观卷叁：《幽溟万米》— 万米深潜极渊与荧光声呐测绘',
  qinzong: '预观卷肆：《微芒擒纵》— 镂空陀飞轮机芯与时间造物',
};

function mountHub(): void {
  const ambientCanvas = document.getElementById('hub-ambient-canvas') as HTMLCanvasElement | null;
  const moodIndicator = document.getElementById('hub-mood-indicator');

  let ambient: HubAmbientEngine | null = null;
  if (ambientCanvas) {
    ambient = new HubAmbientEngine(ambientCanvas);
    ambient.start();
  }

  startCardPreviews();

  document.querySelectorAll<HTMLElement>('[data-pavilion]').forEach((card) => {
    const id = (card.dataset.pavilion ?? 'idle') as PavilionId;
    card.addEventListener('mouseenter', () => {
      ambient?.setMood(id);
      if (moodIndicator) moodIndicator.textContent = MOOD_LABELS[id];
    });
    card.addEventListener('mouseleave', () => {
      ambient?.setMood('idle');
      if (moodIndicator) moodIndicator.textContent = MOOD_LABELS.idle;
    });
  });
}

const hubModule: PavilionModule = {
  html: hubHtml,
  css: hubCss,
  mount: mountHub,
};

export default hubModule;
