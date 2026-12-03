/**
 * 顶部御览导航栏、双境切换器与展厅滚动监听控制器
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { ThemeController, ThemeRealm } from '../core/theme';
import { showToast } from '../core/toast';

export function initNavControls(
  theme: ThemeController,
  onOpenExport: () => void
): void {
  const header = document.getElementById('site-header');
  const btnQinglv = document.getElementById('btn-theme-qinglv');
  const btnYemo = document.getElementById('btn-theme-yemo');
  const btnHeaderExport = document.getElementById('btn-open-export');
  const btnFooterExport = document.getElementById('btn-footer-export');
  const navLinks = document.querySelectorAll<HTMLAnchorElement>('.nav-link');

  const applyThemeButtonState = (realm: ThemeRealm) => {
    btnQinglv?.classList.toggle('is-active', realm === 'qinglv');
    btnQinglv?.setAttribute('aria-pressed', String(realm === 'qinglv'));
    btnYemo?.classList.toggle('is-active', realm === 'yemo');
    btnYemo?.setAttribute('aria-pressed', String(realm === 'yemo'));
  };

  btnQinglv?.addEventListener('click', () => {
    theme.setRealm('qinglv');
    applyThemeButtonState('qinglv');
    showToast('全馆已淡化切入「绢本青绿」昼境');
  });

  btnYemo?.addEventListener('click', () => {
    theme.setRealm('yemo');
    applyThemeButtonState('yemo');
    showToast('全馆已淡化切入「寒江夜墨」夜境');
  });

  btnHeaderExport?.addEventListener('click', onOpenExport);
  btnFooterExport?.addEventListener('click', onOpenExport);

  // 顶部栏滚动阴影
  const onScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  registerScopeCleanup(() => window.removeEventListener('scroll', onScroll));
  onScroll();

  // 展厅锚点高亮监听
  const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section[id]'));
  if ('IntersectionObserver' in window && sections.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((link) => {
              link.classList.toggle('is-active', link.dataset.section === id);
            });
          }
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    sections.forEach((sec) => observer.observe(sec));
    registerScopeCleanup(() => observer.disconnect());
  }
}
