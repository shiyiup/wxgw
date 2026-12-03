/**
 * 《微芒擒纵 · 精密机械与时间造物馆》主控入口
 */

import { initScrollReveal } from '../core/experience';
import { foleyAudio } from '../core/foleyAudio';
import { collectPavilionStamp } from '../core/passport';
import type { PavilionModule } from '../core/router';
import { DualRealmSynchronizer } from '../core/theme';
import { showToast } from '../core/toast';
import { GearLabEngine } from './gearLabEngine';
import { MoonCalendarEngine } from './moonCalendarEngine';
import { downloadPlaquePng, PlaqueConfig, PlaqueStyle, renderCaliberPlaque } from './plaqueExporter';
import qinzongCss from './qinzong.css?inline';
import qinzongHtml from './qinzong.view.html?raw';
import { TourbillonCaliberEngine } from './tourbillonEngine';
import { WatchAudioEngine } from './watchAudioEngine';

function mountQinzong(): void {
  initScrollReveal();
  const caliberCanvas = document.getElementById('caliber-canvas') as HTMLCanvasElement | null;
  const gearCanvas = document.getElementById('gearlab-canvas') as HTMLCanvasElement | null;
  const moonCanvas = document.getElementById('moon-canvas') as HTMLCanvasElement | null;
  if (!caliberCanvas || !gearCanvas || !moonCanvas) return;

  const watchAudio = new WatchAudioEngine();

  const hudPower = document.getElementById('qz-hud-power');
  const hudFreq = document.getElementById('qz-hud-freq');
  const hudSpeed = document.getElementById('qz-hud-speed');
  const hudClock = document.getElementById('qz-hud-clock');

  let lastHudSync = 0;
  const caliber = new TourbillonCaliberEngine(
    caliberCanvas,
    () => watchAudio.triggerEscapementTick(),
    (tel) => {
      const now = performance.now();
      if (now - lastHudSync < 140) return;
      lastHudSync = now;
      if (hudPower) hudPower.textContent = `${tel.powerHours.toFixed(1)} 小时`;
      if (hudFreq) hudFreq.textContent = `${tel.vph.toLocaleString()} vph`;
      if (hudClock) hudClock.textContent = tel.clockText;
    }
  );

  const gearLab = new GearLabEngine(gearCanvas);
  const moonDateEl = document.getElementById('qz-moon-date');
  const moonDescEl = document.getElementById('qz-moon-phase-desc');
  const moonEngine = new MoonCalendarEngine(moonCanvas, (info) => {
    if (moonDateEl) moonDateEl.textContent = info.dateText;
    if (moonDescEl) moonDescEl.textContent = info.phaseDesc;
  });

  caliber.start();

  // 1. 黑曜镂空 ↔ 制表蓝图 整页全帧同步交叉淡化
  const btnObs = document.getElementById('qz-btn-obsidian');
  const btnBp = document.getElementById('qz-btn-blueprint');

  const themeSync = new DualRealmSynchronizer((mix) => {
    caliber.setBlueprintMix(mix);
    gearLab.setBlueprintMix(mix);
    moonEngine.setBlueprintMix(mix);
  }, 850);

  const setTheme = (mode: 'obsidian' | 'blueprint') => {
    btnObs?.classList.toggle('is-active', mode === 'obsidian');
    btnBp?.classList.toggle('is-active', mode === 'blueprint');
    themeSync.transitionTo(mode, mode === 'blueprint' ? 1 : 0);
    showToast(mode === 'obsidian' ? '全馆已切换至「黑曜镂空」高定视界' : '全馆已切换至「制表蓝图」工程图纸');
  };

  btnObs?.addEventListener('click', () => setTheme('obsidian'));
  btnBp?.addEventListener('click', () => setTheme('blueprint'));

  // 2. 首屏慢放、手动上链、拨动表冠
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sp = Number(btn.dataset.speed);
      caliber.setTimeScale(sp);
      document.querySelectorAll('[data-speed]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (hudSpeed) {
        hudSpeed.textContent = sp === 1 ? '1.0× 实时' : sp === 0.25 ? '0.25× 赏析' : '0.1× 慢放';
      }
      showToast(
        sp === 0.1
          ? '已切入 0.1× 超慢放，请细观 6 点位擒纵叉与擒纵轮咬合瞬间'
          : `时间倍率已切换为 ${sp}×`
      );
      if (sp === 0.1) {
        collectPavilionStamp('qinzong');
      }
    });
  });

  const crownSlider = document.getElementById('qz-crown-slider') as HTMLInputElement | null;
  const crownLabel = document.getElementById('qz-crown-offset');
  crownSlider?.addEventListener('input', () => {
    const mins = Number(crownSlider.value);
    caliber.setCrownOffsetMinutes(mins);
    foleyAudio.playCrownClick();
    if (crownLabel) {
      crownLabel.textContent =
        mins === 0 ? '标准时间' : `${mins > 0 ? '+' : ''}${(mins / 60).toFixed(1)} 小时`;
    }
  });

  document.getElementById('qz-btn-wind')?.addEventListener('click', () => {
    const hrs = caliber.windMainspring(12);
    watchAudio.playWindingRatchet();
    foleyAudio.playCrownClick();
    showToast(`手动上链完成 · 当前发条动储 ${hrs.toFixed(1)} / 72.0 小时`);
    collectPavilionStamp('qinzong');
  });

  // 3. 齿轮传动比实验室
  const slZ1 = document.getElementById('qz-sl-z1') as HTMLInputElement | null;
  const slZ2 = document.getElementById('qz-sl-z2') as HTMLInputElement | null;
  const slRpm = document.getElementById('qz-sl-rpm') as HTMLInputElement | null;

  const updateGearLab = () => {
    const z1 = Number(slZ1?.value ?? 24);
    const z2 = Number(slZ2?.value ?? 14);
    const rpm = Number(slRpm?.value ?? 18);
    const m = gearLab.setParams(z1, z2, rpm);

    const setT = (id: string, val: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setT('qz-val-z1', `${z1} 齿`);
    setT('qz-val-z2', `${z2} 齿`);
    setT('qz-val-rpm', `${rpm} rpm`);
    setT('qz-met-ratio', `${m.ratio.toFixed(3)} : 1`);
    setT('qz-met-outrpm', `${m.outRpm.toFixed(1)} rpm`);
    setT('qz-met-torque', `${m.torqueFactor.toFixed(2)}×`);
    setT('qz-met-mode', m.modeText);
  };
  [slZ1, slZ2, slRpm].forEach((el) => el?.addEventListener('input', updateGearLab));
  updateGearLab();

  // 4. 月相万年历交互
  const moonSl = document.getElementById('qz-moon-slider') as HTMLInputElement | null;
  const moonOffLabel = document.getElementById('qz-moon-offset-label');
  const btnMoonAuto = document.getElementById('qz-moon-auto');

  moonSl?.addEventListener('input', () => {
    const d = Number(moonSl.value);
    moonEngine.setAutoAdvance(false);
    btnMoonAuto?.setAttribute('aria-pressed', 'false');
    moonEngine.setDayOffset(d);
    if (moonOffLabel) moonOffLabel.textContent = d === 0 ? '今日' : `${d > 0 ? '+' : ''}${d} 天`;
  });

  btnMoonAuto?.addEventListener('click', () => {
    const next = !moonEngine.isAutoAdvance();
    moonEngine.setAutoAdvance(next);
    btnMoonAuto.setAttribute('aria-pressed', String(next));
    btnMoonAuto.textContent = next ? '暂停星月流转' : '开启星月流转';
  });

  document.getElementById('qz-moon-today')?.addEventListener('click', () => {
    moonEngine.setAutoAdvance(false);
    btnMoonAuto?.setAttribute('aria-pressed', 'false');
    moonEngine.setDayOffset(0);
    if (moonSl) moonSl.value = '0';
    if (moonOffLabel) moonOffLabel.textContent = '今日';
  });

  // 5. 四档振频声学室
  const btnAudioMain = document.getElementById('qz-audio-toggle');
  const btnAudioQuick = document.getElementById('qz-quick-audio');
  const audioStatus = document.getElementById('qz-audio-status');

  const toggleAudio = async () => {
    const on = await watchAudio.toggle();
    if (btnAudioMain) btnAudioMain.textContent = on ? '静音拾音器' : '启听擒纵律动';
    if (btnAudioQuick) {
      btnAudioQuick.setAttribute('aria-pressed', String(on));
      btnAudioQuick.textContent = on ? '嘀嗒中' : '擒纵嘀嗒';
    }
    if (audioStatus) {
      audioStatus.textContent = on
        ? '机械擒纵三冲程嘀嗒声实时合成中（联动 0.1× 慢放）'
        : '机芯拾音器已静音';
    }
  };

  btnAudioMain?.addEventListener('click', toggleAudio);
  btnAudioQuick?.addEventListener('click', toggleAudio);

  document.querySelectorAll<HTMLButtonElement>('[data-vph]').forEach((card) => {
    card.addEventListener('click', () => {
      const vph = Number(card.dataset.vph);
      caliber.setVph(vph);
      document.querySelectorAll('[data-vph]').forEach((c) => c.classList.remove('is-active'));
      card.classList.add('is-active');
      showToast(`机芯振频已调校至 ${vph.toLocaleString()} vph`);
    });
  });

  // 6. 高清独立编号机芯铭牌导出
  const modal = document.getElementById('qz-export-modal');
  const preview = document.getElementById('qz-export-preview') as HTMLCanvasElement | null;
  const inSerial = document.getElementById('qz-in-serial') as HTMLInputElement | null;
  const inOwner = document.getElementById('qz-in-owner') as HTMLInputElement | null;
  const inMotto = document.getElementById('qz-in-motto') as HTMLTextAreaElement | null;
  let plaqueStyle: PlaqueStyle = 'obsidian';

  const getPlaqueCfg = (): PlaqueConfig => {
    const tel = caliber.getTelemetry();
    return {
      style: plaqueStyle,
      serial: inSerial?.value || 'No. 018 / 100',
      owner: inOwner?.value || '微芒藏家珍藏',
      motto: inMotto?.value || '',
      vph: tel.vph,
      powerHours: tel.powerHours,
    };
  };

  const refreshPlaque = () => {
    if (preview) renderCaliberPlaque(preview, caliberCanvas, getPlaqueCfg());
  };

  const openModal = () => {
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    refreshPlaque();
  };

  const closeModal = () => {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  };

  document.getElementById('qz-open-export')?.addEventListener('click', openModal);
  document.getElementById('qz-btn-hero-export')?.addEventListener('click', openModal);
  document.getElementById('qz-footer-export')?.addEventListener('click', openModal);
  document.getElementById('qz-close-export')?.addEventListener('click', closeModal);
  document.getElementById('qz-cancel-export')?.addEventListener('click', closeModal);

  document.querySelectorAll<HTMLButtonElement>('[data-plaque-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      plaqueStyle = btn.dataset.plaqueStyle as PlaqueStyle;
      document.querySelectorAll('[data-plaque-style]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      refreshPlaque();
    });
  });

  [inSerial, inOwner, inMotto].forEach((el) => el?.addEventListener('input', refreshPlaque));

  document.getElementById('qz-export-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    downloadPlaquePng(caliberCanvas, getPlaqueCfg());
    showToast('高清独立编号机芯铭牌（2400×1500）已导出下载');
  });
}

const qinzongModule: PavilionModule = {
  html: qinzongHtml,
  css: qinzongCss,
  mount: mountQinzong,
};

export default qinzongModule;
