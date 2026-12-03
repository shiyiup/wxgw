/**
 * 《幽溟万米》全页滚动深潜、分段深度锚点与发光图鉴吸顶滚轮切卡协同控制器
 * 精确对齐：
 * - 首屏海面 (0m) → 发光图鉴吸顶进入 (120m 透光带)
 * - 滚轮逐次切换 5 层发光生物 (120m → 850m → 2,400m → 4,600m → 10,400m)
 * - 满 5 层继续向下滚轮无缝衔接第三模块「声呐测绘」(10,680m) 直至「鲸歌深渊」(11,000m)
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, lerp } from '../core/theme';
import { DEEP_CREATURES } from './creatureCatalog';

export interface DiveSnapshot {
  depthMeters: number;
  depthRatio: number; // 0 ~ 1（用于水色渐变与深潜进度条）
  activeCreatureIndex: number;
  trackProgress: number; // 0 ~ 1（在第二展厅发光图鉴轨道内的推进比例）
  activeSectionId: string;
}

interface DepthAnchor {
  y: number;
  depth: number;
}

export class ScrollDiveController {
  private headerHeight = 70;
  private secCreatures: HTMLElement;
  private secSonar: HTMLElement;
  private secWhale: HTMLElement;

  private activeCreatureIndex = 0;
  private animRaf: number | null = null;
  private wheelLockUntil = 0;
  private onUpdate: (snapshot: DiveSnapshot) => void;
  private isModalOpen: () => boolean;

  constructor(options: {
    secCreatures: HTMLElement;
    secSonar: HTMLElement;
    secWhale: HTMLElement;
    onUpdate: (snapshot: DiveSnapshot) => void;
    isModalOpen: () => boolean;
  }) {
    this.secCreatures = options.secCreatures;
    this.secSonar = options.secSonar;
    this.secWhale = options.secWhale;
    this.onUpdate = options.onUpdate;
    this.isModalOpen = options.isModalOpen;

    this.bindEvents();
    this.handleScroll();
  }

  /** 计算当前视口下发光图鉴吸顶轨道的起止像素坐标与 5 张卡片精准锚点 */
  private getLayoutMetrics(): {
    trackStart: number;
    trackSpan: number;
    trackEnd: number;
    cardYs: number[];
    sonarY: number;
    whaleY: number;
    maxScroll: number;
    isStickyMode: boolean;
  } {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const trackStart = Math.max(0, this.secCreatures.offsetTop - this.headerHeight);
    const stickyViewportH = Math.max(300, window.innerHeight - this.headerHeight);
    const rawSpan = this.secCreatures.offsetHeight - stickyViewportH;
    const isStickyMode = window.innerWidth > 1020 && rawSpan > 160;
    const trackSpan = isStickyMode ? rawSpan : Math.max(1, this.secCreatures.offsetHeight * 0.6);
    const trackEnd = trackStart + trackSpan;

    const count = DEEP_CREATURES.length;
    const cardYs: number[] = [];
    for (let i = 0; i < count; i++) {
      cardYs.push(trackStart + (trackSpan * i) / (count - 1));
    }

    const sonarY = clamp(this.secSonar.offsetTop - this.headerHeight, trackEnd + 40, maxScroll);
    const whaleY = clamp(this.secWhale.offsetTop - this.headerHeight, sonarY, maxScroll);

    return {
      trackStart,
      trackSpan,
      trackEnd,
      cardYs,
      sonarY,
      whaleY,
      maxScroll,
      isStickyMode,
    };
  }

  /** 将当前页面 scrollY 按分段锚点精确映射为 0 ~ 11,000 米深潜深度 */
  private computeDepthMeters(scrollY: number): { depth: number; trackProgress: number } {
    const m = this.getLayoutMetrics();
    const anchors: DepthAnchor[] = [{ y: 0, depth: 0 }];

    for (let i = 0; i < DEEP_CREATURES.length; i++) {
      anchors.push({ y: m.cardYs[i], depth: DEEP_CREATURES[i].depthMeters });
    }
    anchors.push({ y: m.sonarY, depth: 10680 });
    anchors.push({ y: m.maxScroll, depth: 11000 });

    const y = clamp(scrollY, 0, m.maxScroll);
    let depth = 0;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (y <= b.y || i === anchors.length - 2) {
        const span = Math.max(1, b.y - a.y);
        const t = clamp((y - a.y) / span, 0, 1);
        depth = lerp(a.depth, b.depth, t);
        break;
      }
    }

    const trackProgress = clamp((y - m.trackStart) / Math.max(1, m.trackSpan), 0, 1);
    return { depth: Math.round(depth), trackProgress };
  }

  /** 自定义三次缓动平滑滚动（不受 CSS scroll-behavior 干扰，切卡跟手利落） */
  public smoothScrollToY(targetY: number, duration = 520): void {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const dest = clamp(targetY, 0, maxScroll);
    const startY = window.scrollY;
    const delta = dest - startY;

    if (Math.abs(delta) < 2) {
      window.scrollTo(0, dest);
      return;
    }

    if (this.animRaf !== null) {
      cancelAnimationFrame(this.animRaf);
    }

    const startTime = performance.now();
    const step = (now: number) => {
      const p = clamp((now - startTime) / duration, 0, 1);
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      window.scrollTo(0, startY + delta * eased);
      if (p < 1) {
        this.animRaf = requestAnimationFrame(step);
      } else {
        this.animRaf = null;
      }
    };
    this.animRaf = requestAnimationFrame(step);
  }

  /** 主动跳转至指定发光生物卡片对应的精确深度锚点 */
  public scrollToCreature(index: number): void {
    const m = this.getLayoutMetrics();
    const clamped = clamp(index, 0, DEEP_CREATURES.length - 1);
    this.activeCreatureIndex = clamped;
    if (m.isStickyMode) {
      this.wheelLockUntil = performance.now() + 540;
      this.smoothScrollToY(m.cardYs[clamped], 520);
    } else {
      this.emitState(window.scrollY, clamped);
    }
  }

  /** 跳转至指定展厅（兼顾吸顶锚点对齐） */
  public scrollToSection(sectionId: string): void {
    const m = this.getLayoutMetrics();
    if (sectionId === 'sec-abyss') {
      this.smoothScrollToY(0, 560);
    } else if (sectionId === 'sec-creatures') {
      this.smoothScrollToY(m.cardYs[0], 560);
    } else if (sectionId === 'sec-sonar') {
      this.smoothScrollToY(m.sonarY, 580);
    } else if (sectionId === 'sec-whale') {
      this.smoothScrollToY(m.whaleY, 600);
    }
  }

  private bindEvents(): void {
    window.addEventListener('scroll', this.handleScroll, { passive: true });
    window.addEventListener('resize', this.handleScroll, { passive: true });
    window.addEventListener('wheel', this.handleWheel, { passive: false });
    registerScopeCleanup(() => {
      window.removeEventListener('scroll', this.handleScroll);
      window.removeEventListener('resize', this.handleScroll);
      window.removeEventListener('wheel', this.handleWheel);
      if (this.animRaf !== null) {
        cancelAnimationFrame(this.animRaf);
        this.animRaf = null;
      }
    });
  }

  private handleScroll = (): void => {
    const y = window.scrollY;
    const m = this.getLayoutMetrics();

    // 桌面吸顶模式下，由滚轮轨道进度实时驱动左侧 5 张发光生物卡自动切换
    if (m.isStickyMode) {
      if (y <= m.trackStart) {
        this.activeCreatureIndex = 0;
      } else if (y >= m.trackEnd) {
        this.activeCreatureIndex = DEEP_CREATURES.length - 1;
      } else {
        const p = clamp((y - m.trackStart) / Math.max(1, m.trackSpan), 0, 1);
        this.activeCreatureIndex = clamp(Math.round(p * (DEEP_CREATURES.length - 1)), 0, DEEP_CREATURES.length - 1);
      }
    }

    this.emitState(y, this.activeCreatureIndex);
  };

  /**
   * 发光图鉴吸顶区间内智能滚轮单步切换：
   * - 滚轮向下每滚一下，卡片顺次切至下一层（120m → 850m → 2400m → 4600m → 10400m）
   * - 到达第 5 张卡（10400m）后继续向下滚轮，丝滑滚入第三模块「声呐测绘」
   * - 向上滚轮逐层回潜，回到第 1 张卡（120m）后继续向上滚轮自然回到首屏海面
   */
  private handleWheel = (e: WheelEvent): void => {
    if (this.isModalOpen()) return;
    if (Math.abs(e.deltaY) < 6) return;

    const m = this.getLayoutMetrics();
    if (!m.isStickyMode) return;

    const y = window.scrollY;
    const inTrackZone = y >= m.trackStart - 32 && y <= m.trackEnd + 32;
    if (!inTrackZone) return;

    const now = performance.now();
    // 动画过渡与防抖锁期间吞掉多余惯性脉冲，确保滚一下只切一张卡
    if (now < this.wheelLockUntil || this.animRaf !== null) {
      e.preventDefault();
      return;
    }

    const goingDown = e.deltaY > 0;
    const lastIdx = DEEP_CREATURES.length - 1;

    if (goingDown) {
      // 刚滚入图鉴边缘尚未停稳在第 1 张卡（120m）时，先柔和吸合至第 1 张卡，避免直接跳过透光带
      if (y < m.trackStart - 6) {
        e.preventDefault();
        this.activeCreatureIndex = 0;
        this.wheelLockUntil = now + 460;
        this.smoothScrollToY(m.cardYs[0], 420);
        return;
      }
      if (this.activeCreatureIndex < lastIdx) {
        e.preventDefault();
        const nextIdx = this.activeCreatureIndex + 1;
        this.activeCreatureIndex = nextIdx;
        this.wheelLockUntil = now + 480;
        this.smoothScrollToY(m.cardYs[nextIdx], 480);
      } else if (y < m.sonarY - 24) {
        // 已停在第 5 张卡（超深渊带 10,400m），再往下滚轮直接丝滑进入第三模块「声呐测绘」
        e.preventDefault();
        this.wheelLockUntil = now + 540;
        this.smoothScrollToY(m.sonarY, 540);
      }
    } else {
      // 从声呐测绘向上回滚刚触及图鉴底缘时，先柔和吸合至第 5 张卡（10,400m）
      if (y > m.trackEnd + 6) {
        e.preventDefault();
        this.activeCreatureIndex = lastIdx;
        this.wheelLockUntil = now + 460;
        this.smoothScrollToY(m.cardYs[lastIdx], 420);
        return;
      }
      if (this.activeCreatureIndex > 0) {
        e.preventDefault();
        const prevIdx = this.activeCreatureIndex - 1;
        this.activeCreatureIndex = prevIdx;
        this.wheelLockUntil = now + 480;
        this.smoothScrollToY(m.cardYs[prevIdx], 480);
      }
      // 若已在第 1 张卡且继续向上滚轮，不拦截，自然回滚至首屏海面
    }
  };

  private emitState(scrollY: number, creatureIdx: number): void {
    const m = this.getLayoutMetrics();
    const { depth, trackProgress } = this.computeDepthMeters(scrollY);
    const depthRatio = clamp(depth / 11000, 0, 1);

    let activeSectionId = 'sec-abyss';
    if (scrollY >= m.whaleY - 120) activeSectionId = 'sec-whale';
    else if (scrollY >= m.sonarY - 120) activeSectionId = 'sec-sonar';
    else if (scrollY >= m.trackStart - 120) activeSectionId = 'sec-creatures';

    this.onUpdate({
      depthMeters: depth,
      depthRatio,
      activeCreatureIndex: creatureIdx,
      trackProgress,
      activeSectionId,
    });
  }
}
