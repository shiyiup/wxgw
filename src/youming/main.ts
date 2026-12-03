/**
 * 《幽溟万米 · 深海极渊与发光生物馆》总控入口
 * 集成：滚动深度精准锚点联动、发光图鉴吸顶滚轮逐层切换、双境全帧淡化、声呐扫描与鲸歌声景
 */

import { initScrollReveal } from '../core/experience';
import { foleyAudio } from '../core/foleyAudio';
import { collectPavilionStamp } from '../core/passport';
import type { PavilionModule } from '../core/router';
import { DualRealmSynchronizer, lerp, lerpColor, rgbToCss } from '../core/theme';
import { showToast } from '../core/toast';
import { AbyssAudioEngine } from './abyssAudioEngine';
import { AbyssHeroEngine } from './abyssEngine';
import { CreatureStageRenderer, DEEP_CREATURES } from './creatureCatalog';
import { DiveLogConfig, downloadDiveLogPng, renderDiveLog } from './diveLogExporter';
import { ScrollDiveController } from './scrollDiveController';
import { SonarScannerEngine } from './sonarEngine';
import youmingCss from './youming.css?inline';
import youmingHtml from './youming.view.html?raw';

function mountYouming(): void {
  initScrollReveal();
  const abyssCanvas = document.getElementById('abyss-canvas') as HTMLCanvasElement | null;
  const creatureCanvas = document.getElementById('creature-canvas') as HTMLCanvasElement | null;
  const sonarCanvas = document.getElementById('sonar-canvas') as HTMLCanvasElement | null;
  const secCreatures = document.getElementById('sec-creatures');
  const secSonar = document.getElementById('sec-sonar');
  const secWhale = document.getElementById('sec-whale');
  if (!abyssCanvas || !creatureCanvas || !sonarCanvas || !secCreatures || !secSonar || !secWhale) {
    return;
  }

  const heroEngine = new AbyssHeroEngine(abyssCanvas);
  const creatureStage = new CreatureStageRenderer(creatureCanvas);
  const audioEngine = new AbyssAudioEngine();

  let maxReachedDepth = 200;
  let discoveredCount = 0;
  let renderedCreatureIdx = -1;

  const sonarReadout = document.getElementById('ym-sonar-readout');
  const sonarEngine = new SonarScannerEngine(
    sonarCanvas,
    () => audioEngine.playSonarPing(),
    (found, total, lastName) => {
      discoveredCount = found;
      if (sonarReadout) {
        sonarReadout.textContent = lastName
          ? `最新发现：${lastName} · 已探测地标 ${found} / ${total}`
          : `已探测地标：${found} / ${total} · 点击海图扫描`;
      }
      if (lastName) {
        showToast(`声呐回波锁定海底奇观：${lastName}`);
        collectPavilionStamp('youming');
      }
    }
  );

  heroEngine.start();

  // 1. 准备发光图鉴 DOM 与卡片渲染
  const zoneList = document.getElementById('ym-zone-list');
  const railFill = document.getElementById('ym-zone-rail-fill');
  const stepHint = document.getElementById('ym-step-hint');
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.ym-nav-link'));
  const modal = document.getElementById('ym-export-modal');

  const applyCreatureView = (idx: number) => {
    if (idx === renderedCreatureIdx) return;
    const isInitial = renderedCreatureIdx === -1;
    renderedCreatureIdx = idx;
    const c = DEEP_CREATURES[idx];
    if (!c) return;

    if (!isInitial) {
      foleyAudio.playDepthChamber(idx);
    }
    if (idx === DEEP_CREATURES.length - 1) {
      collectPavilionStamp('youming');
    }

    creatureStage.setCreature(c);
    zoneList
      ?.querySelectorAll('.ym-zone-btn')
      .forEach((b, i) => b.classList.toggle('is-active', i === idx));

    const setTxt = (id: string, val: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt('ym-cr-zone', c.zone);
    setTxt('ym-cr-name', c.name);
    setTxt('ym-cr-depth', c.depthLabel);
    setTxt('ym-cr-desc', c.desc);
    setTxt('ym-cr-pressure', c.pressure);
    setTxt('ym-cr-glow', c.glow);
    setTxt('ym-cr-trait', c.trait);

    if (stepHint) {
      const next = DEEP_CREATURES[idx + 1];
      stepHint.textContent = next
        ? `水层 ${idx + 1} / ${DEEP_CREATURES.length} · 向下滚轮潜至 ${next.depthMeters.toLocaleString()} 米`
        : `水层 ${DEEP_CREATURES.length} / ${DEEP_CREATURES.length} · 继续向下滚轮进入声呐测绘`;
    }
  };

  // 2. 右上角压强深度计、海色渐变与发光图鉴滚轮轨道全联动
  const backdrop = document.getElementById('ym-depth-backdrop');
  const gaugeMeters = document.getElementById('ym-gauge-meters');
  const gaugeFill = document.getElementById('ym-gauge-fill');
  const gaugeZone = document.getElementById('ym-gauge-zone');
  const gaugePressure = document.getElementById('ym-gauge-pressure');
  const gaugeTemp = document.getElementById('ym-gauge-temp');

  const diveController = new ScrollDiveController({
    secCreatures,
    secSonar,
    secWhale,
    isModalOpen: () => Boolean(modal && !modal.hidden),
    onUpdate: (snap) => {
      const depth = snap.depthMeters;
      const ratio = snap.depthRatio;
      maxReachedDepth = Math.max(maxReachedDepth, depth);
      heroEngine.setDepthRatio(ratio);

      // 右上角实时深度计、水压与温跃层水温
      if (gaugeMeters) gaugeMeters.textContent = depth.toLocaleString();
      if (gaugeFill) gaugeFill.style.width = `${Math.max(2, ratio * 100).toFixed(1)}%`;
      if (gaugePressure) gaugePressure.textContent = `${(0.1 + depth * 0.01).toFixed(1)} MPa`;

      const temp =
        depth < 1200 ? lerp(24, 4.5, depth / 1200) : lerp(4.5, 1.4, (depth - 1200) / 9800);
      if (gaugeTemp) gaugeTemp.textContent = `${temp.toFixed(1)} °C`;

      if (gaugeZone) {
        if (depth < 200) gaugeZone.textContent = '透光带 · 阳光表层';
        else if (depth < 1000) gaugeZone.textContent = '暮光带 · 微光幻境';
        else if (depth < 4000) gaugeZone.textContent = '午夜带 · 永恒幽暗';
        else if (depth < 6000) gaugeZone.textContent = '深渊带 · 高压孤寂';
        else gaugeZone.textContent = '超深渊带 · 挑战者深渊';
      }

      // 全屏实时海色深度渐变（从海面清蓝潜入万米极黑）
      if (backdrop) {
        // 使用非线性感官曲线，让 0~2400m 间海色由亮转深层次更丰富
        const visualDarkness = Math.pow(ratio, 0.52);
        const topC = lerpColor({ r: 12, g: 76, b: 118 }, { r: 2, g: 7, b: 14 }, visualDarkness);
        const botC = lerpColor({ r: 5, g: 34, b: 58 }, { r: 1, g: 3, b: 7 }, Math.pow(ratio, 0.48));
        backdrop.style.background = `linear-gradient(180deg, ${rgbToCss(topC)} 0%, ${rgbToCss(botC)} 100%)`;
      }

      // 同步左侧 5 张发光生物卡片、水深光柱与顶部展厅导航高亮
      applyCreatureView(snap.activeCreatureIndex);
      if (railFill) {
        const pct = 12 + snap.trackProgress * 88;
        railFill.style.height = `${pct.toFixed(1)}%`;
      }
      navLinks.forEach((link) => {
        const targetId = link.getAttribute('href')?.replace('#', '');
        link.classList.toggle('is-active', targetId === snap.activeSectionId);
      });
    },
  });

  // 渲染左侧 5 张水层卡片（点击时同步平滑深潜至对应深度锚点）
  if (zoneList) {
    DEEP_CREATURES.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ym-zone-btn${idx === 0 ? ' is-active' : ''}`;
      btn.innerHTML = `<small>${c.zone}</small><strong>${c.name}</strong>`;
      btn.addEventListener('click', () => {
        applyCreatureView(idx);
        diveController.scrollToCreature(idx);
      });
      zoneList.appendChild(btn);
    });
  }
  applyCreatureView(0);

  // 顶栏导航与首屏「开始下潜探索 ↓」接入平滑锚点深潜
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#sec-"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const id = anchor.getAttribute('href')?.replace('#', '');
      if (!id) return;
      e.preventDefault();
      diveController.scrollToSection(id);
    });
  });

  // 3. 实景潜航 / 声呐测绘 整页全帧同步交叉淡化切换
  const btnDive = document.getElementById('ym-btn-dive');
  const btnSonar = document.getElementById('ym-btn-sonar');

  const themeSync = new DualRealmSynchronizer((mix) => {
    heroEngine.setSonarMix(mix);
    creatureStage.setSonarMix(mix);
  }, 850);

  const setMode = (mode: 'dive' | 'sonar') => {
    btnDive?.classList.toggle('is-active', mode === 'dive');
    btnSonar?.classList.toggle('is-active', mode === 'sonar');
    themeSync.transitionTo(mode, mode === 'sonar' ? 1 : 0);
    showToast(mode === 'dive' ? '已切回「实景潜航」光学视界' : '已切入「声呐测绘」多波束模式');
  };

  btnDive?.addEventListener('click', () => setMode('dive'));
  btnSonar?.addEventListener('click', () => setMode('sonar'));

  document.getElementById('ym-btn-pulse')?.addEventListener('click', () => {
    heroEngine.triggerBioPulse();
  });

  // 4. 声呐扫描控制
  document.getElementById('ym-sonar-ping')?.addEventListener('click', () => sonarEngine.emitPing());
  const btnAutoPing = document.getElementById('ym-sonar-auto');
  btnAutoPing?.addEventListener('click', () => {
    const next = !sonarEngine.isAutoPing();
    sonarEngine.setAutoPing(next);
    btnAutoPing.setAttribute('aria-pressed', String(next));
  });
  document.getElementById('ym-sonar-reset')?.addEventListener('click', () => {
    sonarEngine.resetTerrain();
    showToast('已重新生成深海沟地貌与隐藏地标');
  });

  // 5. 纯算法鲸歌与深海声景
  const btnAudioMain = document.getElementById('ym-audio-toggle');
  const btnAudioQuick = document.getElementById('ym-quick-audio');
  const audioStatus = document.getElementById('ym-audio-status');

  const toggleAudio = async () => {
    const on = await audioEngine.toggle();
    if (btnAudioMain) btnAudioMain.textContent = on ? '关闭深海听音' : '开启深海听音';
    if (btnAudioQuick) {
      btnAudioQuick.setAttribute('aria-pressed', String(on));
      btnAudioQuick.textContent = on ? '听音中' : '深海鲸歌';
    }
    if (audioStatus) {
      audioStatus.textContent = on ? '水听器运行中 · 实时合成座头鲸吟唱与极渊暗流' : '水听器已静默';
    }
  };

  btnAudioMain?.addEventListener('click', toggleAudio);
  btnAudioQuick?.addEventListener('click', toggleAudio);

  const bindSl = (id: string, outId: string, key: 'whale' | 'rumble' | 'ping') => {
    const sl = document.getElementById(id) as HTMLInputElement | null;
    const out = document.getElementById(outId);
    sl?.addEventListener('input', () => {
      const v = Number(sl.value);
      if (out) out.textContent = `${v}%`;
      audioEngine.setLevel(key, v / 100);
    });
  };
  bindSl('ym-sl-whale', 'ym-val-whale', 'whale');
  bindSl('ym-sl-rumble', 'ym-val-rumble', 'rumble');
  bindSl('ym-sl-ping', 'ym-val-ping', 'ping');

  // 6. 高清潜航日志导出弹窗
  const preview = document.getElementById('ym-export-preview') as HTMLCanvasElement | null;
  const inVessel = document.getElementById('ym-log-vessel') as HTMLInputElement | null;
  const inPilot = document.getElementById('ym-log-pilot') as HTMLInputElement | null;
  const inNote = document.getElementById('ym-log-note') as HTMLTextAreaElement | null;

  const getLogConfig = (): DiveLogConfig => ({
    vessel: inVessel?.value || '幽溟号 · DSV-11000',
    pilot: inPilot?.value || '深海观测员',
    note: inNote?.value || '',
    maxDepth: maxReachedDepth,
    discoveredCount,
  });

  const refreshLog = () => {
    if (preview) renderDiveLog(preview, abyssCanvas, sonarCanvas, getLogConfig());
  };

  const openModal = () => {
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    refreshLog();
  };

  const closeModal = () => {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  };

  document.getElementById('ym-open-export')?.addEventListener('click', openModal);
  document.getElementById('ym-btn-hero-export')?.addEventListener('click', openModal);
  document.getElementById('ym-footer-export')?.addEventListener('click', openModal);
  document.getElementById('ym-close-export')?.addEventListener('click', closeModal);
  document.getElementById('ym-cancel-export')?.addEventListener('click', closeModal);
  [inVessel, inPilot, inNote].forEach((el) => el?.addEventListener('input', refreshLog));

  document.getElementById('ym-export-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    downloadDiveLogPng(abyssCanvas, sonarCanvas, getLogConfig());
    showToast('高清潜航科考日志（2400×1500）已导出下载');
  });
}

const youmingModule: PavilionModule = {
  html: youmingHtml,
  css: youmingCss,
  mount: mountYouming,
};

export default youmingModule;
