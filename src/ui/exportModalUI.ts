/**
 * 自定义题跋印章与高清长卷装裱导出弹窗控制器
 */

import { registerScopeCleanup } from '../core/lifecycle';
import { collectPavilionStamp } from '../core/passport';
import { SealStyle } from '../core/seal';
import { showToast } from '../core/toast';
import {
  downloadHighResScroll,
  ExportSourceMode,
  renderMountedScroll,
  ScrollExportConfig,
  SilkBorderTheme,
} from '../engines/scrollExporter';

const CLASSICAL_POEMS: string[] = [
  '远岫浮青霭，寒江映碧空。轻舟随雾去，一笔揽千峰。',
  '石青叠翠微，云气满寒矶。独坐听松雨，扁舟带月归。',
  '山色空蒙处，溪声入耳清。研成千里碧，纸上起风雷。',
  '雪霁千山静，江寒一钓深。墨痕浮淡月，留与后人寻。',
  '朝暾染赭峦，飞鹭破轻烟。谁寄青绿卷，长留天地间。',
];

export function initExportModalUI(
  landscapeCanvas: HTMLCanvasElement,
  studioCanvas: HTMLCanvasElement
): {
  openModal: (initialSource?: ExportSourceMode, isNightRealm?: boolean) => void;
} {
  const modal = document.getElementById('export-modal');
  const previewCanvas = document.getElementById('export-preview-canvas') as HTMLCanvasElement | null;
  const sourceTag = document.getElementById('export-source-tag');
  const form = document.getElementById('export-config-form') as HTMLFormElement | null;

  const inputTitle = document.getElementById('input-scroll-title') as HTMLInputElement | null;
  const inputDate = document.getElementById('input-scroll-date') as HTMLInputElement | null;
  const inputPoem = document.getElementById('input-scroll-poem') as HTMLTextAreaElement | null;
  const inputAuthor = document.getElementById('input-scroll-author') as HTMLInputElement | null;
  const inputSeal = document.getElementById('input-seal-text') as HTMLInputElement | null;

  const btnClose = document.getElementById('btn-close-export');
  const btnCancel = document.getElementById('btn-cancel-export');
  const btnRandomPoem = document.getElementById('btn-random-poem');

  const sourceBtns = document.querySelectorAll<HTMLButtonElement>('[data-export-source]');
  const silkBtns = document.querySelectorAll<HTMLButtonElement>('[data-silk]');
  const sealBtns = document.querySelectorAll<HTMLButtonElement>('[data-seal-style]');

  let poemIdx = 0;

  const config: ScrollExportConfig = {
    source: 'landscape',
    silk: 'antique',
    title: inputTitle?.value || '千峰青绿',
    date: inputDate?.value || '岁次丙午仲冬',
    poem: inputPoem?.value || CLASSICAL_POEMS[0],
    author: inputAuthor?.value || '青岚居士题',
    sealText: inputSeal?.value || '千峰馆印',
    sealStyle: 'zhu',
  };

  const sourceNames: Record<ExportSourceMode, string> = {
    landscape: '画心：首屏实时分形青绿长卷',
    studio: '画心：生宣水墨画案作品',
    blend: '画心：分形山水叠生宣丹青',
  };

  const refreshPreview = () => {
    if (!previewCanvas) return;
    config.title = inputTitle?.value || '千峰青绿';
    config.date = inputDate?.value || '';
    config.poem = inputPoem?.value || '';
    config.author = inputAuthor?.value || '';
    config.sealText = inputSeal?.value || '千峰';

    if (sourceTag) {
      sourceTag.textContent = sourceNames[config.source];
    }
    renderMountedScroll(previewCanvas, landscapeCanvas, studioCanvas, config);
  };

  const setActiveButton = (
    list: NodeListOf<HTMLButtonElement>,
    attr: 'exportSource' | 'silk' | 'sealStyle',
    value: string
  ) => {
    list.forEach((b) => {
      b.classList.toggle('is-active', b.dataset[attr] === value);
    });
  };

  const openModal = (initialSource: ExportSourceMode = 'landscape', isNightRealm = false) => {
    if (!modal) return;
    config.source = initialSource;
    config.silk = isNightRealm ? 'obsidian' : 'antique';
    setActiveButton(sourceBtns, 'exportSource', config.source);
    setActiveButton(silkBtns, 'silk', config.silk);

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    refreshPreview();
  };

  const closeModal = () => {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  };

  sourceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      config.source = btn.dataset.exportSource as ExportSourceMode;
      setActiveButton(sourceBtns, 'exportSource', config.source);
      refreshPreview();
    });
  });

  silkBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      config.silk = btn.dataset.silk as SilkBorderTheme;
      setActiveButton(silkBtns, 'silk', config.silk);
      refreshPreview();
    });
  });

  sealBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      config.sealStyle = btn.dataset.sealStyle as SealStyle;
      setActiveButton(sealBtns, 'sealStyle', config.sealStyle);
      refreshPreview();
    });
  });

  [inputTitle, inputDate, inputPoem, inputAuthor, inputSeal].forEach((el) => {
    el?.addEventListener('input', refreshPreview);
  });

  btnRandomPoem?.addEventListener('click', () => {
    poemIdx = (poemIdx + 1) % CLASSICAL_POEMS.length;
    if (inputPoem) {
      inputPoem.value = CLASSICAL_POEMS[poemIdx];
    }
    refreshPreview();
  });

  btnClose?.addEventListener('click', closeModal);
  btnCancel?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && modal && !modal.hidden) {
      closeModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  registerScopeCleanup(() => window.removeEventListener('keydown', onKeyDown));

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    refreshPreview();
    downloadHighResScroll(landscapeCanvas, studioCanvas, config);
    showToast('高清手卷装裱图（2880×1260）已导出下载');
    collectPavilionStamp('qinglv');
  });

  return { openModal };
}
