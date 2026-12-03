/**
 * 首屏青绿山水长卷控制条与天象铭牌 UI 控制器
 */

import { showToast } from '../core/toast';
import {
  formatShichen,
  formatWeatherName,
  LandscapeEngine,
  WeatherType,
} from '../engines/landscapeEngine';

export interface HeroControlsCallbacks {
  onWeatherChange: (weather: WeatherType) => void;
  onRequestExportHero: () => void;
}

export function initHeroControls(
  engine: LandscapeEngine,
  callbacks: HeroControlsCallbacks
): {
  syncFromEngine: () => void;
  updateRealmSeal: (isNight: boolean) => void;
} {
  const timeSlider = document.getElementById('time-slider') as HTMLInputElement | null;
  const btnAutoTime = document.getElementById('btn-time-auto');
  const btnRoam = document.getElementById('btn-scroll-roam');
  const btnReseed = document.getElementById('btn-reseed-peaks');
  const btnHeroExport = document.getElementById('btn-hero-export');
  const hudShichen = document.getElementById('hud-shichen');
  const hudWeather = document.getElementById('hud-weather');
  const realmSeal = document.getElementById('hero-realm-seal');
  const poemLine = document.getElementById('hero-poem-line');

  const weatherBtns = document.querySelectorAll<HTMLButtonElement>('[data-weather]');

  const syncFromEngine = () => {
    const st = engine.getState();
    if (timeSlider && document.activeElement !== timeSlider) {
      timeSlider.value = st.hour.toFixed(2);
    }
    if (hudShichen) {
      hudShichen.textContent = formatShichen(st.hour);
    }
    if (hudWeather) {
      hudWeather.textContent = formatWeatherName(st.weather);
    }
  };

  const updateRealmSeal = (isNight: boolean) => {
    if (realmSeal) {
      realmSeal.textContent = isNight ? '寒江夜墨' : '绢本青绿';
    }
    if (poemLine) {
      poemLine.textContent = isNight
        ? '寒江孤舟静 · 残月照墨峦'
        : '烟岚随指散 · 碧水点波生';
    }
  };

  timeSlider?.addEventListener('input', () => {
    // 用户手动推演时辰时暂停自动流转，避免进度条被抢回
    engine.setAutoTime(false);
    btnAutoTime?.classList.remove('is-active');
    btnAutoTime?.setAttribute('aria-pressed', 'false');
    engine.setHour(Number(timeSlider.value));
    syncFromEngine();
  });

  btnAutoTime?.addEventListener('click', () => {
    const next = !engine.getState().autoTime;
    engine.setAutoTime(next);
    btnAutoTime.classList.toggle('is-active', next);
    btnAutoTime.setAttribute('aria-pressed', String(next));
    showToast(next ? '十二时辰光阴已恢复徐徐流转' : '已定格当前时辰天色');
  });

  weatherBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = btn.dataset.weather as WeatherType;
      engine.setWeather(w);
      weatherBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      syncFromEngine();
      callbacks.onWeatherChange(w);
      showToast(`山川天象已转入「${formatWeatherName(w)}」`);
    });
  });

  btnRoam?.addEventListener('click', () => {
    const next = !engine.getState().autoRoam;
    engine.setAutoRoam(next);
    btnRoam.setAttribute('aria-pressed', String(next));
    btnRoam.textContent = next ? '长卷缓行' : '驻足观山';
  });

  btnReseed?.addEventListener('click', () => {
    engine.reseedPeaks();
    showToast('已另起分形新峰，请览新卷山川');
  });

  btnHeroExport?.addEventListener('click', () => {
    callbacks.onRequestExportHero();
  });

  syncFromEngine();
  return { syncFromEngine, updateRealmSeal };
}
