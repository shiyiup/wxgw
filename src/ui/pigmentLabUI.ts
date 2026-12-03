/**
 * 矿石颜料研色调色台交互 UI 控制器
 */

import { showToast } from '../core/toast';
import {
  MINERAL_SPECIMENS,
  MixedPigmentResult,
  PigmentMortarEngine,
} from '../engines/pigmentEngine';

export interface SavedSwatch {
  hex: string;
  name: string;
}

export interface PigmentLabCallbacks {
  onSendColorToStudio: (hex: string, name: string) => void;
  onSaveSwatch: (swatch: SavedSwatch) => void;
}

export function initPigmentLabUI(
  engine: PigmentMortarEngine,
  callbacks: PigmentLabCallbacks
): { updateResultView: (result: MixedPigmentResult) => void } {
  const specimenGrid = document.getElementById('specimen-grid');
  const finenessFill = document.getElementById('fineness-fill');
  const finenessStage = document.getElementById('fineness-stage');
  const statusText = document.getElementById('mortar-status-text');
  const recipeHex = document.getElementById('recipe-hex-code');
  const swatchPreview = document.getElementById('mixed-swatch-preview');
  const colorNameEl = document.getElementById('mixed-color-name');
  const colorDescEl = document.getElementById('mixed-color-desc');
  const ingredientList = document.getElementById('ingredient-list');
  const savedGrid = document.getElementById('saved-swatches-grid');
  const savedCount = document.getElementById('saved-swatch-count');

  const btnAddGlue = document.getElementById('btn-add-glue');
  const btnAutoGrind = document.getElementById('btn-auto-grind');
  const btnClearMortar = document.getElementById('btn-clear-mortar');
  const btnSendStudio = document.getElementById('btn-send-to-studio');
  const btnSaveSwatch = document.getElementById('btn-save-swatch');

  const savedSwatches: SavedSwatch[] = [];

  // 渲染八大古法矿石标本匣
  if (specimenGrid) {
    specimenGrid.innerHTML = '';
    for (const spec of MINERAL_SPECIMENS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'specimen-card';
      btn.innerHTML = `
        <div class="specimen-card-top">
          <span class="mineral-stone" style="background: ${spec.hex}"></span>
          <div>
            <div class="specimen-name">${spec.name}</div>
            <div class="specimen-mineral">${spec.mineral}</div>
          </div>
        </div>
        <p class="specimen-desc">${spec.usage}</p>
      `;
      btn.addEventListener('click', () => {
        engine.addMineral(spec.id, 1);
        showToast(`已添「${spec.name}」原石入钵，可画圈细研`);
      });
      specimenGrid.appendChild(btn);
    }
  }

  const renderSavedSwatches = () => {
    if (!savedGrid || !savedCount) return;
    savedCount.textContent = `${savedSwatches.length} / 8`;
    savedGrid.innerHTML = '';

    if (savedSwatches.length === 0) {
      savedGrid.innerHTML = '<div class="saved-swatch-empty">尚无自研色碟，点击上方按钮收存</div>';
      return;
    }

    for (const sw of savedSwatches) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'saved-swatch-btn';
      btn.style.background = sw.hex;
      btn.title = `${sw.name} (${sw.hex}) · 点击传至生宣画案`;
      btn.innerHTML = `<span>${sw.name}</span>`;
      btn.addEventListener('click', () => {
        callbacks.onSendColorToStudio(sw.hex, sw.name);
      });
      savedGrid.appendChild(btn);
    }
  };

  renderSavedSwatches();

  btnAddGlue?.addEventListener('click', () => {
    engine.addWaterAndGlue();
    showToast('已点入清水与古法桃胶，色浆更趋温润');
  });

  btnAutoGrind?.addEventListener('click', () => {
    engine.triggerAutoGrind();
    showToast('玉杵徐徐研转，矿石渐成细泥');
  });

  btnClearMortar?.addEventListener('click', () => {
    engine.clearMortar();
    showToast('已洗净青瓷研钵');
  });

  btnSendStudio?.addEventListener('click', () => {
    const res = engine.getResult();
    if (res.ingredients.length === 0) {
      showToast('请先择矿石入钵研磨，再蘸色作画');
      return;
    }
    callbacks.onSendColorToStudio(res.hex, res.name);
    document.getElementById('gallery-studio')?.scrollIntoView({ behavior: 'smooth' });
  });

  btnSaveSwatch?.addEventListener('click', () => {
    const res = engine.getResult();
    if (res.ingredients.length === 0) {
      showToast('钵内尚空，无法收存色碟');
      return;
    }
    if (savedSwatches.length >= 8) {
      savedSwatches.shift();
    }
    const sw: SavedSwatch = { hex: res.hex, name: res.name };
    savedSwatches.push(sw);
    renderSavedSwatches();
    callbacks.onSaveSwatch(sw);
    showToast(`已收存特调古色「${res.name}」至色碟`);
  });

  const updateResultView = (result: MixedPigmentResult) => {
    const pct = Math.round(result.fineness * 100);
    if (finenessFill) finenessFill.style.width = `${pct}%`;

    if (finenessStage) {
      if (result.ingredients.length === 0) finenessStage.textContent = '空钵';
      else if (pct < 30) finenessStage.textContent = '粗砂';
      else if (pct < 65) finenessStage.textContent = '中细';
      else if (pct < 90) finenessStage.textContent = '匀润';
      else finenessStage.textContent = '入妙';
    }

    if (statusText) {
      statusText.textContent =
        result.ingredients.length === 0
          ? '请择左侧原石入钵，再于钵内画圈研磨'
          : pct >= 88
            ? '矿粉已研极细，胶色融和，正宜蘸笔入画'
            : '按住鼠标于钵内画圈研磨，令矿晶化泥成色';
    }

    if (recipeHex) recipeHex.textContent = result.hex;
    if (swatchPreview) swatchPreview.style.background = result.hex;
    if (colorNameEl) colorNameEl.textContent = result.name;
    if (colorDescEl) colorDescEl.textContent = result.desc;

    if (ingredientList) {
      ingredientList.innerHTML = '';
      if (result.ingredients.length === 0) {
        ingredientList.innerHTML = '<li class="ingredient-item"><span>暂无矿料</span><span>0%</span></li>';
      } else {
        for (const item of result.ingredients) {
          const li = document.createElement('li');
          li.className = 'ingredient-item';
          li.innerHTML = `
            <span class="ingredient-left">
              <span class="ingredient-dot" style="background: ${item.specimen.hex}"></span>
              <span>${item.specimen.name}</span>
            </span>
            <strong>${item.percent}%</strong>
          `;
          ingredientList.appendChild(li);
        }
      }
    }
  };

  return { updateResultView };
}
