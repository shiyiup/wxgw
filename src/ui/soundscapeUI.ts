/**
 * 纯算法声景雅集交互 UI 与水墨声波示波画布
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { lerpColor, rgbToCss, ThemeRealm } from '../core/theme';
import { showToast } from '../core/toast';
import { SoundLevels, SoundscapeEngine } from '../engines/audioEngine';
import { WeatherType } from '../engines/landscapeEngine';

const SOUND_PRESETS: Record<string, { label: string; levels: SoundLevels }> = {
  breeze: {
    label: '松风朗日',
    levels: { wind: 0.48, rain: 0.04, stream: 0.36, guqin: 0.38 },
  },
  rain: {
    label: '烟雨江南',
    levels: { wind: 0.36, rain: 0.82, stream: 0.56, guqin: 0.25 },
  },
  night: {
    label: '寒江独钓',
    levels: { wind: 0.52, rain: 0.1, stream: 0.22, guqin: 0.54 },
  },
  stream: {
    label: '空山清泉',
    levels: { wind: 0.26, rain: 0.0, stream: 0.84, guqin: 0.42 },
  },
};

export function initSoundscapeUI(engine: SoundscapeEngine): {
  syncAtmosphere: (weather: WeatherType, realm: ThemeRealm) => void;
  setThemeMix: (mix: number) => void;
  toggleFromHeader: () => Promise<void>;
} {
  const btnMaster = document.getElementById('btn-audio-toggle');
  const btnQuick = document.getElementById('btn-quick-audio');
  const quickLabel = document.getElementById('quick-audio-label');
  const chkSync = document.getElementById('chk-audio-sync') as HTMLInputElement | null;
  const visCanvas = document.getElementById('audio-visualizer') as HTMLCanvasElement | null;

  const sliders: Record<keyof SoundLevels, HTMLInputElement | null> = {
    wind: document.getElementById('slider-wind') as HTMLInputElement | null,
    rain: document.getElementById('slider-rain') as HTMLInputElement | null,
    stream: document.getElementById('slider-stream') as HTMLInputElement | null,
    guqin: document.getElementById('slider-guqin') as HTMLInputElement | null,
  };

  const labels: Record<keyof SoundLevels, HTMLElement | null> = {
    wind: document.getElementById('val-wind'),
    rain: document.getElementById('val-rain'),
    stream: document.getElementById('val-stream'),
    guqin: document.getElementById('val-guqin'),
  };

  let themeMix = 0;

  const reflectPlayingUI = (playing: boolean) => {
    if (btnMaster) {
      btnMaster.textContent = playing ? '静息声景' : '启声听岚';
    }
    if (btnQuick) {
      btnQuick.classList.toggle('is-playing', playing);
      btnQuick.setAttribute('aria-pressed', String(playing));
    }
    if (quickLabel) {
      quickLabel.textContent = playing ? '清音中' : '听风';
    }
  };

  const reflectSliderUI = (levels: SoundLevels) => {
    (Object.keys(sliders) as Array<keyof SoundLevels>).forEach((key) => {
      const pct = Math.round(levels[key] * 100);
      const input = sliders[key];
      const out = labels[key];
      if (input) input.value = String(pct);
      if (out) out.textContent = `${pct}%`;
    });
  };

  const togglePlay = async () => {
    try {
      const playing = await engine.toggle();
      reflectPlayingUI(playing);
      showToast(playing ? '已开启纯算法风雨溪流声景' : '自然声景已归于静谧');
    } catch {
      showToast('浏览器音频引擎启动受阻，请再次轻点开启');
    }
  };

  btnMaster?.addEventListener('click', togglePlay);
  btnQuick?.addEventListener('click', togglePlay);

  (Object.keys(sliders) as Array<keyof SoundLevels>).forEach((key) => {
    sliders[key]?.addEventListener('input', () => {
      const pct = Number(sliders[key]?.value ?? 0);
      if (labels[key]) labels[key]!.textContent = `${pct}%`;
      engine.setLevel(key, pct / 100);
      // 用户手动精调声源时取消自动跟随，避免覆盖
      if (chkSync) chkSync.checked = false;
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-sound-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const key = btn.dataset.soundPreset ?? '';
      const preset = SOUND_PRESETS[key];
      if (!preset) return;
      if (chkSync) chkSync.checked = false;
      engine.setAllLevels(preset.levels);
      reflectSliderUI(preset.levels);
      if (!engine.isRunning()) {
        await togglePlay();
      }
      showToast(`已切换声景意境「${preset.label}」`);
    });
  });

  // 水墨远山风格实时声波可视化
  if (visCanvas) {
    const ctx = visCanvas.getContext('2d');
    const waveData = new Uint8Array(new ArrayBuffer(128));
    let phase = 0;

    const drawVis = () => {
      if (ctx) {
        const w = visCanvas.width;
        const h = visCanvas.height;
        ctx.clearRect(0, 0, w, h);

        const active = engine.readWaveform(waveData);
        phase += active ? 0.032 : 0.012;

        // 绘制两重柔美水墨声波峰峦
        const layers = [
          { amp: 1.0, yBase: h * 0.56, alpha: 0.46, shift: 0 },
          { amp: 0.58, yBase: h * 0.68, alpha: 0.28, shift: 1.8 },
        ];

        for (const l of layers) {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let i = 0; i < waveData.length; i++) {
            const x = (i / (waveData.length - 1)) * w;
            const norm = (waveData[i] - 128) / 128;
            const gentle = Math.sin(i * 0.14 + phase + l.shift) * (active ? 16 : 6);
            const y = l.yBase + norm * 72 * l.amp + gentle * l.amp;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();

          const grad = ctx.createLinearGradient(0, h * 0.2, 0, h);
          const topCol = lerpColor({ r: 34, g: 96, b: 94 }, { r: 110, g: 174, b: 190 }, themeMix);
          const botCol = lerpColor({ r: 242, g: 234, b: 216 }, { r: 18, g: 30, b: 42 }, themeMix);
          grad.addColorStop(0, rgbToCss(topCol, l.alpha));
          grad.addColorStop(1, rgbToCss(botCol, 0.04));
          ctx.fillStyle = grad;
          ctx.fill();

          const strokeCol = lerpColor({ r: 28, g: 78, b: 82 }, { r: 170, g: 212, b: 226 }, themeMix);
          ctx.strokeStyle = rgbToCss(strokeCol, l.alpha + 0.15);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      if (alive) {
        rafId = requestAnimationFrame(drawVis);
      }
    };
    let alive = true;
    let rafId = requestAnimationFrame(drawVis);
    registerScopeCleanup(() => {
      alive = false;
      cancelAnimationFrame(rafId);
    });
  }

  reflectSliderUI(engine.getLevels());

  return {
    syncAtmosphere: (weather: WeatherType, realm: ThemeRealm) => {
      engine.setRealm(realm);
      if (!chkSync?.checked) return;
      const derived = engine.deriveLevelsForAtmosphere(weather, realm);
      engine.setAllLevels(derived);
      reflectSliderUI(derived);
    },
    setThemeMix: (mix: number) => {
      themeMix = mix;
    },
    toggleFromHeader: togglePlay,
  };
}
