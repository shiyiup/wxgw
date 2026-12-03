/**
 * 全站高定体验增强模块：
 * 1. 主题定制策展微光标光环（保留原生鼠标指针）
 * 2. 步移景异卷轴入场显影（Scroll Reveal）
 * 3. 画布视口可见性静谧休眠调度器（滚出视口自动暂停动画释放 GPU/CPU）
 */

import { registerScopeCleanup } from './lifecycle';
import type { PavilionKey } from './transition';

/** 1. 启用或切换主题定制策展微光标光环（仅精细桌面指针生效） */
export function initArtCursor(theme: PavilionKey): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const existing = document.querySelector<HTMLElement>('.art-cursor-ring');
  if (existing) {
    existing.setAttribute('data-cursor-theme', theme);
    return;
  }

  const ring = document.createElement('div');
  ring.className = 'art-cursor-ring';
  ring.setAttribute('data-cursor-theme', theme);
  ring.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring);

  let targetX = -100;
  let targetY = -100;
  let curX = -100;
  let curY = -100;
  let visible = false;
  let rafRunning = false;

  const tick = () => {
    const dx = targetX - curX;
    const dy = targetY - curY;
    curX += dx * 0.22;
    curY += dy * 0.22;
    ring.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
      requestAnimationFrame(tick);
    } else {
      rafRunning = false;
    }
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!visible) {
        curX = targetX;
        curY = targetY;
        visible = true;
        ring.classList.add('is-active');
      }
      if (!rafRunning) {
        rafRunning = true;
        requestAnimationFrame(tick);
      }

      const overInteractive = Boolean(
        (e.target as HTMLElement | null)?.closest('a, button, input[type="range"], label.switch-label')
      );
      ring.classList.toggle('is-hovering', overInteractive);
    },
    { passive: true }
  );

  window.addEventListener('pointerdown', () => ring.classList.add('is-pressing'), { passive: true });
  window.addEventListener('pointerup', () => ring.classList.remove('is-pressing'), { passive: true });
  document.addEventListener('pointerleave', () => {
    visible = false;
    ring.classList.remove('is-active');
  });
}

/** 2. 步移景异卷轴入场动效：避开首屏与吸顶粘性轨道，对各展厅板块施加雅致渐显 */
export function initScrollReveal(): void {
  if (!('IntersectionObserver' in window)) return;

  const selectors = [
    '.section-header',
    '.pigment-workbench > *',
    '.studio-shell',
    '.soundscape-panel',
    '.sm-sec-header',
    '.sm-joinery-layout > *',
    '.sm-roof-layout > *',
    '.sm-sound-panel',
    '.ym-sonar-shell',
    '.ym-audio-panel',
    '.qz-sec-header',
    '.qz-lab-layout > *',
    '.qz-moon-layout > *',
    '.qz-audio-panel',
  ];

  const targets = Array.from(document.querySelectorAll<HTMLElement>(selectors.join(', ')));
  if (targets.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1, rootMargin: '0px 0px -48px 0px' }
  );

  targets.forEach((el, idx) => {
    // 已经在首屏可见的元素直接展示，避免等待
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return;
    el.classList.add('reveal-item');
    el.style.transitionDelay = `${(idx % 3) * 70}ms`;
    observer.observe(el);
  });

  registerScopeCleanup(() => observer.disconnect());
}

/** 3. 画布视口可见性静谧休眠调度器：滚离视口自动暂停重渲染，滚回立即唤醒，切馆自动断开 */
export function observeElementVisibility(
  element: Element,
  onChange: (isVisible: boolean) => void
): () => void {
  if (!('IntersectionObserver' in window)) {
    onChange(true);
    return () => {};
  }

  let current = true;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const next = entry.isIntersecting;
        if (next !== current) {
          current = next;
          onChange(next);
        }
      }
    },
    { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
  );

  observer.observe(element);
  const stop = () => observer.disconnect();
  registerScopeCleanup(stop);
  return stop;
}
