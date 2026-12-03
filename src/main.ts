/**
 * 《千峰青绿 · 动态丹青与山水造境馆》全局入口
 * 统一协调双境域交叉淡化、首屏分形山水、矿石研色台、生宣水墨画案、纯算法声景与高清手卷导出
 */

import { initScrollReveal } from './core/experience';
import { collectPavilionStamp } from './core/passport';
import type { PavilionModule } from './core/router';
import { ThemeController } from './core/theme';
import { SoundscapeEngine } from './engines/audioEngine';
import { InkCanvasEngine } from './engines/inkCanvasEngine';
import { LandscapeEngine } from './engines/landscapeEngine';
import { PigmentMortarEngine } from './engines/pigmentEngine';
import componentsCss from './styles/components.css?inline';
import layoutCss from './styles/layout.css?inline';
import tokensCss from './styles/tokens.css?inline';
import { initExportModalUI } from './ui/exportModalUI';
import { initHeroControls } from './ui/heroControls';
import { initNavControls } from './ui/navControls';
import { initPigmentLabUI } from './ui/pigmentLabUI';
import { initSoundscapeUI } from './ui/soundscapeUI';
import { initStudioUI } from './ui/studioUI';
import qinglvHtml from './views/qinglv.view.html?raw';

function bootstrapMuseum(): void {
  initScrollReveal();
  const landscapeCanvas = document.getElementById('landscape-canvas') as HTMLCanvasElement | null;
  const mortarCanvas = document.getElementById('mortar-canvas') as HTMLCanvasElement | null;
  const studioInkCanvas = document.getElementById('studio-ink-canvas') as HTMLCanvasElement | null;
  const studioGuideCanvas = document.getElementById('studio-guide-canvas') as HTMLCanvasElement | null;

  if (!landscapeCanvas || !mortarCanvas || !studioInkCanvas || !studioGuideCanvas) {
    throw new Error('展馆核心画布容器缺失，无法初始化互动引擎');
  }

  // 1. 初始化双境域交叉淡化控制器
  const themeController = new ThemeController();

  // 2. 初始化纯算法声景引擎与 UI
  const soundEngine = new SoundscapeEngine();
  const soundUI = initSoundscapeUI(soundEngine);

  // 3. 初始化生宣水墨画案引擎
  const inkEngine = new InkCanvasEngine(studioInkCanvas, studioGuideCanvas);

  // 4. 初始化高清长卷装裱导出弹窗
  const exportUI = initExportModalUI(landscapeCanvas, studioInkCanvas);

  // 5. 初始化首屏实时分形青绿山水长卷引擎与交互栏
  let syncHeroHud: (() => void) | null = null;
  const landscapeEngine = new LandscapeEngine(landscapeCanvas, () => {
    syncHeroHud?.();
  });
  const heroUI = initHeroControls(landscapeEngine, {
    onWeatherChange: (weather) => {
      soundUI.syncAtmosphere(weather, themeController.getRealm());
    },
    onRequestExportHero: () => {
      exportUI.openModal('landscape', themeController.getRealm() === 'yemo');
    },
  });
  syncHeroHud = heroUI.syncFromEngine;

  // 6. 初始化画案 UI，衔接装裱导出
  const studioUI = initStudioUI(inkEngine, () => {
    const mode = inkEngine.hasArtwork() ? 'studio' : 'blend';
    exportUI.openModal(mode, themeController.getRealm() === 'yemo');
  });

  // 7. 初始化矿石研色台引擎与 UI，实现特调古色无缝传至生宣画案
  let updatePigmentView: ((res: ReturnType<PigmentMortarEngine['getResult']>) => void) | null = null;
  const mortarEngine = new PigmentMortarEngine(mortarCanvas, (res) => {
    updatePigmentView?.(res);
  });
  const pigmentUI = initPigmentLabUI(mortarEngine, {
    onSendColorToStudio: (hex, name) => {
      studioUI.addAndSelectColor(hex, name);
      collectPavilionStamp('qinglv');
    },
    onSaveSwatch: (swatch) => {
      studioUI.addPaletteItem(swatch.hex, swatch.name);
      collectPavilionStamp('qinglv');
    },
  });
  updatePigmentView = pigmentUI.updateResultView;
  updatePigmentView(mortarEngine.getResult());

  // 8. 初始化顶部导航与双境切换器
  initNavControls(themeController, () => {
    exportUI.openModal('landscape', themeController.getRealm() === 'yemo');
  });

  // 9. 订阅双境域平滑插值权重，整页同步交叉淡化所有视觉与声学引擎
  themeController.subscribe((mix, realm) => {
    landscapeEngine.setThemeMix(mix);
    mortarEngine.setThemeMix(mix);
    soundUI.setThemeMix(mix);
    heroUI.updateRealmSeal(realm === 'yemo');
    soundUI.syncAtmosphere(landscapeEngine.getState().weather, realm);
  });

  // 10. 启动主动画引擎
  landscapeEngine.start();
  mortarEngine.start();
}

const qinglvModule: PavilionModule = {
  html: qinglvHtml,
  css: `${tokensCss}\n${layoutCss}\n${componentsCss}`,
  mount: bootstrapMuseum,
};

export default qinglvModule;
