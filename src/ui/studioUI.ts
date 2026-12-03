/**
 * 宣纸水墨晕染画案交互 UI 控制器
 */

import { showToast } from '../core/toast';
import { BrushKind, InkCanvasEngine } from '../engines/inkCanvasEngine';

export interface StudioPaletteItem {
  hex: string;
  name: string;
}

const DEFAULT_STUDIO_PALETTE: StudioPaletteItem[] = [
  { hex: '#222b32', name: '徽州松烟' },
  { hex: '#1c5368', name: '头青石青' },
  { hex: '#2f785c', name: '二绿石绿' },
  { hex: '#9d5b34', name: '古法赭石' },
  { hex: '#c99b2e', name: '明润藤黄' },
  { hex: '#b03428', name: '辰州朱砂' },
  { hex: '#c9a34e', name: '冷光泥金' },
  { hex: '#ebe5d3', name: '胡粉蛤白' },
];

export function initStudioUI(
  engine: InkCanvasEngine,
  onRequestExportStudio: () => void
): {
  addAndSelectColor: (hex: string, name: string) => void;
  addPaletteItem: (hex: string, name: string) => void;
} {
  const brushGroup = document.getElementById('brush-type-group');
  const sizeSlider = document.getElementById('studio-size') as HTMLInputElement | null;
  const sizeVal = document.getElementById('studio-size-val');
  const wetSlider = document.getElementById('studio-wetness') as HTMLInputElement | null;
  const wetVal = document.getElementById('studio-wetness-val');
  const densitySlider = document.getElementById('studio-density') as HTMLInputElement | null;
  const densityVal = document.getElementById('studio-density-val');

  const btnGuide = document.getElementById('btn-studio-guide');
  const btnUndo = document.getElementById('btn-studio-undo');
  const btnClear = document.getElementById('btn-studio-clear');
  const btnExport = document.getElementById('btn-studio-export');

  const paletteWrap = document.getElementById('studio-palette-swatches');
  const activeNameEl = document.getElementById('studio-active-color-name');

  const palette: StudioPaletteItem[] = [...DEFAULT_STUDIO_PALETTE];
  let activeHex = palette[0].hex;
  let guideShown = false;

  const formatDensityLabel = (v: number): string => {
    if (v >= 85) return '焦浓';
    if (v >= 65) return '浓';
    if (v >= 45) return '重';
    if (v >= 28) return '淡';
    return '清';
  };

  const renderPalette = () => {
    if (!paletteWrap) return;
    paletteWrap.innerHTML = '';

    for (const item of palette) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `studio-color-chip${item.hex === activeHex ? ' is-active' : ''}`;
      btn.innerHTML = `
        <span class="studio-color-dot" style="background: ${item.hex}"></span>
        <span>${item.name}</span>
      `;
      btn.addEventListener('click', () => {
        selectColor(item.hex, item.name);
      });
      paletteWrap.appendChild(btn);
    }
  };

  const selectColor = (hex: string, name: string) => {
    activeHex = hex;
    engine.setColor(hex, name);
    if (activeNameEl) activeNameEl.textContent = name;
    renderPalette();
  };

  const addPaletteItem = (hex: string, name: string) => {
    const exists = palette.some((p) => p.hex.toLowerCase() === hex.toLowerCase() && p.name === name);
    if (!exists) {
      palette.unshift({ hex, name });
      if (palette.length > 14) {
        palette.pop();
      }
      renderPalette();
    }
  };

  const addAndSelectColor = (hex: string, name: string) => {
    addPaletteItem(hex, name);
    selectColor(hex, name);
    showToast(`画案笔端已蘸取自研古色「${name}」`);
  };

  // 笔毫切换
  brushGroup?.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.brush as BrushKind;
      engine.setBrush(kind);
      brushGroup.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
    });
  });

  sizeSlider?.addEventListener('input', () => {
    const v = Number(sizeSlider.value);
    engine.setSize(v);
    if (sizeVal) sizeVal.textContent = String(v);
  });

  wetSlider?.addEventListener('input', () => {
    const v = Number(wetSlider.value);
    engine.setWetness(v / 100);
    if (wetVal) wetVal.textContent = `${v}%`;
  });

  densitySlider?.addEventListener('input', () => {
    const v = Number(densitySlider.value);
    engine.setDensity(v / 100);
    if (densityVal) densityVal.textContent = formatDensityLabel(v);
  });

  btnGuide?.addEventListener('click', () => {
    guideShown = !guideShown;
    engine.setGuideVisible(guideShown);
    btnGuide.setAttribute('aria-pressed', String(guideShown));
    showToast(guideShown ? '已铺展宋画山水浅稿，可随形点染' : '已隐去临摹浅稿，回归留白生宣');
  });

  btnUndo?.addEventListener('click', () => {
    const ok = engine.undo();
    if (!ok) showToast('已回退至起笔之处');
  });

  btnClear?.addEventListener('click', () => {
    engine.clear();
    showToast('已换展一张全新生宣');
  });

  btnExport?.addEventListener('click', () => {
    onRequestExportStudio();
  });

  renderPalette();
  return { addAndSelectColor, addPaletteItem };
}
