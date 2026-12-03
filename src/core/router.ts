/**
 * 万象格物 · 单页哈希路由调度内核（Hash Router）
 * 统一路由规范：
 * - 总馆：#/
 * - 卷壹《千峰青绿》：#/qinglv
 * - 卷贰《天工榫卯》：#/sunmao
 * - 卷叁《幽溟万米》：#/youming
 * - 卷肆《微芒擒纵》：#/qinzong
 */

import { initArtCursor } from './experience';
import { PavilionScope, runInScope } from './lifecycle';
import { initPassportWidget } from './passport';
import { syncPavilionFavicon } from './pavilionLogos';
import { PAVILION_META, PavilionKey, revealCurtain, showCurtain } from './transition';

export interface PavilionModule {
  html: string;
  css: string;
  mount: () => void;
}

export const PAVILION_ROUTES: Record<PavilionKey, string> = {
  hub: '#/',
  qinglv: '#/qinglv',
  sunmao: '#/sunmao',
  youming: '#/youming',
  qinzong: '#/qinzong',
};

const VALID_KEYS = new Set<PavilionKey>(['hub', 'qinglv', 'sunmao', 'youming', 'qinzong']);

/** 将浏览器当前 hash 字符串解析为展馆标识，未知路径平滑兜底回总馆 */
export function resolveHashKey(rawHash: string): PavilionKey {
  const cleaned = rawHash
    .replace(/^#/, '')
    .split('?')[0]
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .replace(/\.html$/i, '')
    .toLowerCase();

  if (!cleaned || cleaned === 'index' || cleaned === 'hub') {
    return 'hub';
  }
  if (VALID_KEYS.has(cleaned as PavilionKey)) {
    return cleaned as PavilionKey;
  }
  return 'hub';
}

/** 按需动态懒加载对应展馆模块，实现分馆代码与 Three.js 依赖零浪费按需拉取 */
async function loadPavilionModule(key: PavilionKey): Promise<PavilionModule> {
  switch (key) {
    case 'qinglv': {
      const m = await import('../main');
      return m.default;
    }
    case 'sunmao': {
      const m = await import('../sunmao/main');
      return m.default;
    }
    case 'youming': {
      const m = await import('../youming/main');
      return m.default;
    }
    case 'qinzong': {
      const m = await import('../qinzong/main');
      return m.default;
    }
    default: {
      const m = await import('../hub/main');
      return m.default;
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** 启动全局哈希路由系统与跨馆无缝启幕调度 */
export function startHashRouter(): void {
  const appRoot = document.getElementById('app-root');
  const styleSlot = document.getElementById('pavilion-active-style');
  if (!appRoot || !styleSlot) {
    throw new Error('缺少单页应用挂载容器 #app-root 或样式槽 #pavilion-active-style');
  }

  let activeKey: PavilionKey | null = null;
  let activeScope: PavilionScope | null = null;
  let navToken = 0;

  // 保护页内章节锚点（例如 #sec-dougong / #gallery-pigment）：改为平滑滚动而不覆盖展馆哈希路由
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;

    const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href') || '';
    if (!rawHref.startsWith('#') || rawHref.startsWith('#/')) return;

    const targetId = rawHref.slice(1);
    if (!targetId) return;
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    e.preventDefault();
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  const navigateTo = async (targetKey: PavilionKey, isInitial: boolean): Promise<void> => {
    if (!isInitial && targetKey === activeKey) return;

    const token = ++navToken;
    const meta = PAVILION_META[targetKey];

    // 1. 拉起目标展馆专属启幕帷幕
    showCurtain(targetKey, isInitial);

    // 2. 并行按需拉取目标展馆模块，并在切馆时留出优雅落幕缓冲帧
    const [mod] = await Promise.all([
      loadPavilionModule(targetKey),
      isInitial ? sleep(120) : sleep(360),
    ]);

    // 若期间用户又快速切换至其他路由，放弃过期的挂载提交
    if (token !== navToken) return;

    // 3. 彻底销毁上一展馆的全部动画帧、事件监听、音频与 WebGL 上下文
    if (activeScope) {
      activeScope.dispose();
      activeScope = null;
    }

    // 4. 同步切换根状态、标题、标签页专属图标、单一展馆样式表与 DOM 模板（零样式串扰）
    document.body.style.overflow = '';
    document.title = meta.pageTitle;
    syncPavilionFavicon(targetKey);
    document.documentElement.setAttribute('data-pavilion', targetKey);
    if (meta.initialTheme) {
      document.documentElement.setAttribute('data-theme', meta.initialTheme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    document.documentElement.style.backgroundColor = meta.pageBg;

    styleSlot.textContent = mod.css;
    appRoot.innerHTML = mod.html;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });

    // 5. 同步微光标主题与左下角随行停靠坞（返回总馆 + 游馆印册）
    initArtCursor(targetKey);
    initPassportWidget(targetKey);

    // 6. 在隔离的生命周期作用域内挂载目标展馆全部引擎
    const nextScope = new PavilionScope();
    activeScope = nextScope;
    activeKey = targetKey;

    runInScope(nextScope, () => {
      mod.mount();
    });

    // 若回返总馆，确保总馆画匣上的集印状态徽标在 DOM 挂载后立即可见
    if (targetKey === 'hub') {
      initPassportWidget('hub');
    }

    // 7. 等待首帧绘制就绪后柔和揭开启幕帷幕
    await sleep(isInitial ? 160 : 120);
    if (token !== navToken) return;
    revealCurtain();
  };

  window.addEventListener('hashchange', () => {
    const nextKey = resolveHashKey(window.location.hash);
    void navigateTo(nextKey, false);
  });

  // 首次载入：若无 hash 或不规范 hash，平稳规范化为对应哈希地址而不产生多余历史记录
  const initialKey = resolveHashKey(window.location.hash);
  const canonicalHash = PAVILION_ROUTES[initialKey];
  if (window.location.hash !== canonicalHash) {
    window.history.replaceState(null, '', canonicalHash);
  }
  void navigateTo(initialKey, true);
}
