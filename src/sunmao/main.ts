/**
 * 《天工榫卯 · 东方古建营造交互馆》主控入口
 */

import { initScrollReveal } from '../core/experience';
import { foleyAudio } from '../core/foleyAudio';
import { collectPavilionStamp } from '../core/passport';
import type { PavilionModule } from '../core/router';
import { DualRealmSynchronizer } from '../core/theme';
import { showToast } from '../core/toast';
import { BlueprintConfig, BlueprintStyle, downloadBlueprintPng, renderBlueprint } from './blueprintExporter';
import { DOUGONG_PARTS, Dougong3DEngine } from './dougong3dEngine';
import { JOINERY_SPECS, JoineryBenchEngine } from './joineryBenchEngine';
import { RoofPhysicsEngine } from './roofPhysicsEngine';
import sunmaoCss from './sunmao.css?inline';
import sunmaoHtml from './sunmao.view.html?raw';
import { WoodAudioEngine } from './woodAudioEngine';

function mountSunmao(): void {
  initScrollReveal();
  const dougongCanvas = document.getElementById('dougong-canvas') as HTMLCanvasElement | null;
  const joineryCanvas = document.getElementById('joinery-canvas') as HTMLCanvasElement | null;
  const roofCanvas = document.getElementById('roof-canvas') as HTMLCanvasElement | null;
  if (!dougongCanvas || !joineryCanvas || !roofCanvas) return;

  // 1. 初始化四大核心引擎
  const dougong = new Dougong3DEngine(dougongCanvas);
  const woodAudio = new WoodAudioEngine();

  const joineryStatus = document.getElementById('sm-joinery-status');
  const joinery = new JoineryBenchEngine(joineryCanvas, (locked, prog) => {
    if (joineryStatus) {
      joineryStatus.textContent = locked
        ? '严丝合缝 · 已锁定'
        : prog > 0.1
          ? `推入进度 ${Math.round(prog * 100)}%`
          : '待试装（请拖动右侧阳榫）';
    }
    if (locked) {
      woodAudio.playFitClick();
      foleyAudio.playWoodSnap();
      showToast('咔嗒！榫卯已严丝合缝咬合锁定');
      collectPavilionStamp('sunmao');
    }
  });

  const roof = new RoofPhysicsEngine(roofCanvas);
  dougong.start();

  // 2. 双境域全帧同步交叉淡化（暮阁烛影 mix=0 ↔ 营造白描 mix=1）
  const btnZhuying = document.getElementById('sm-btn-zhuying');
  const btnBaimiao = document.getElementById('sm-btn-baimiao');
  const hudRealm = document.getElementById('sm-hud-realm');

  const themeSync = new DualRealmSynchronizer((mix) => {
    dougong.setThemeMix(mix);
    joinery.setThemeMix(mix);
    roof.setThemeMix(mix);
  }, 850);

  const setRealm = (mode: 'zhuying' | 'baimiao') => {
    btnZhuying?.classList.toggle('is-active', mode === 'zhuying');
    btnBaimiao?.classList.toggle('is-active', mode === 'baimiao');
    if (hudRealm) hudRealm.textContent = mode === 'zhuying' ? '暮阁烛影' : '营造白描';
    themeSync.transitionTo(mode, mode === 'baimiao' ? 1 : 0);
    showToast(mode === 'zhuying' ? '全馆已切换至「暮阁烛影」' : '全馆已切换至「营造白描」');
  };

  btnZhuying?.addEventListener('click', () => setRealm('zhuying'));
  btnBaimiao?.addEventListener('click', () => setRealm('baimiao'));

  // 3. 首屏斗拱拆解与构件铭牌交互
  const explodeSlider = document.getElementById('sm-explode-slider') as HTMLInputElement | null;
  const hudExplode = document.getElementById('sm-hud-explode');
  const partChipsWrap = document.getElementById('sm-part-chips');
  const partNameEl = document.getElementById('sm-part-name');
  const partDescEl = document.getElementById('sm-part-desc');

  const setExplodeRatio = (r: number) => {
    dougong.setExplode(r);
    const pct = Math.round(r * 100);
    if (explodeSlider) explodeSlider.value = String(pct);
    if (hudExplode) hudExplode.textContent = `${pct}%`;
    if (r >= 0.8) {
      collectPavilionStamp('sunmao');
    }
  };

  explodeSlider?.addEventListener('input', () => {
    setExplodeRatio(Number(explodeSlider.value) / 100);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-explode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-explode]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      setExplodeRatio(Number(btn.dataset.explode));
    });
  });

  // 渲染木构铭牌按钮
  if (partChipsWrap) {
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = 'sm-part-chip is-active';
    allChip.textContent = '总览';
    allChip.addEventListener('click', () => {
      dougong.setSelectedPart(null);
      partChipsWrap.querySelectorAll('.sm-part-chip').forEach((c) => c.classList.remove('is-active'));
      allChip.classList.add('is-active');
      if (partNameEl) partNameEl.textContent = '五铺作双抄单下昂斗拱（总览）';
      if (partDescEl) partDescEl.textContent = '全朵斗拱共十一重构件，不施寸铁而借力学平衡撑起飞檐。';
    });
    partChipsWrap.appendChild(allChip);

    for (const part of DOUGONG_PARTS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sm-part-chip';
      chip.textContent = part.name.split('（')[0];
      chip.addEventListener('click', () => {
        dougong.setSelectedPart(part.id);
        partChipsWrap.querySelectorAll('.sm-part-chip').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        if (partNameEl) partNameEl.textContent = part.name;
        if (partDescEl) partDescEl.textContent = part.desc;
      });
      partChipsWrap.appendChild(chip);
    }
  }

  const btnAutoRot = document.getElementById('sm-btn-autorotate');
  btnAutoRot?.addEventListener('click', () => {
    const next = !dougong.isAutoRotate();
    dougong.setAutoRotate(next);
    btnAutoRot.setAttribute('aria-pressed', String(next));
  });

  document.getElementById('sm-btn-resetview')?.addEventListener('click', () => {
    dougong.resetView();
  });

  // 4. 经典榫卯试装台切换
  const jTabs = document.getElementById('sm-joinery-tabs');
  const jName = document.getElementById('sm-joinery-name');
  const jTag = document.getElementById('sm-joinery-tag');
  const jDesc = document.getElementById('sm-joinery-desc');

  if (jTabs) {
    JOINERY_SPECS.forEach((spec, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sm-jtab${idx === 0 ? ' is-active' : ''}`;
      btn.textContent = spec.name;
      btn.addEventListener('click', () => {
        jTabs.querySelectorAll('.sm-jtab').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        joinery.setKind(spec.id);
        if (jName) jName.textContent = spec.name;
        if (jTag) jTag.textContent = spec.tag;
        if (jDesc) jDesc.textContent = spec.desc;
      });
      jTabs.appendChild(btn);
    });
  }

  document.getElementById('sm-btn-auto-fit')?.addEventListener('click', () => joinery.triggerAutoFit());
  document.getElementById('sm-btn-reset-fit')?.addEventListener('click', () => joinery.reset());

  // 5. 飞檐举折力学控制
  const pitchSl = document.getElementById('sm-roof-pitch') as HTMLInputElement | null;
  const eaveSl = document.getElementById('sm-roof-eave') as HTMLInputElement | null;
  const loadSl = document.getElementById('sm-roof-load') as HTMLInputElement | null;

  const updateRoof = () => {
    const pitch = Number(pitchSl?.value ?? 33) / 100;
    const eave = Number(eaveSl?.value ?? 24) / 10;
    const load = Number(loadSl?.value ?? 48);
    const m = roof.setParams({ pitchRatio: pitch, eaveSpan: eave, loadKn: load });

    const setText = (id: string, txt: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText('sm-roof-pitch-val', `${pitch.toFixed(2)}`);
    setText('sm-roof-eave-val', `${eave.toFixed(1)} 米`);
    setText('sm-roof-load-val', `${load} 千牛`);
    setText('sm-metric-moment', `${m.moment} kN·m`);
    setText('sm-metric-damp', `${m.dampRate}%`);
    setText('sm-metric-drain', m.drainGrade);
    setText('sm-metric-safe', m.safetyState);
  };

  [pitchSl, eaveSl, loadSl].forEach((el) => el?.addEventListener('input', updateRoof));
  updateRoof();

  // 6. 木作与檐角风铃声景
  const btnAudioMain = document.getElementById('sm-audio-toggle');
  const btnAudioQuick = document.getElementById('sm-quick-audio');
  const audioStatus = document.getElementById('sm-audio-status');

  const toggleSound = async () => {
    const on = await woodAudio.toggle();
    if (btnAudioMain) btnAudioMain.textContent = on ? '静息檐铃' : '启声听阁';
    if (btnAudioQuick) {
      btnAudioQuick.setAttribute('aria-pressed', String(on));
      btnAudioQuick.textContent = on ? '清音中' : '檐铃声景';
    }
    if (audioStatus) {
      audioStatus.textContent = on ? '檐角铜风铃与木作清音实时合成中' : '声景已归于静谧';
    }
  };

  btnAudioMain?.addEventListener('click', toggleSound);
  btnAudioQuick?.addEventListener('click', toggleSound);

  const bindAudioSlider = (id: string, valId: string, key: 'chime' | 'wood' | 'breeze' | 'bell') => {
    const sl = document.getElementById(id) as HTMLInputElement | null;
    const out = document.getElementById(valId);
    sl?.addEventListener('input', () => {
      const v = Number(sl.value);
      if (out) out.textContent = `${v}%`;
      woodAudio.setLevel(key, v / 100);
    });
  };
  bindAudioSlider('sm-sl-chime', 'sm-val-chime', 'chime');
  bindAudioSlider('sm-sl-wood', 'sm-val-wood', 'wood');
  bindAudioSlider('sm-sl-breeze', 'sm-val-breeze', 'breeze');
  bindAudioSlider('sm-sl-bell', 'sm-val-bell', 'bell');

  // 7. 高清古建营造蓝图导出弹窗
  const modal = document.getElementById('sm-export-modal');
  const preview = document.getElementById('sm-export-preview') as HTMLCanvasElement | null;
  const bpTitle = document.getElementById('sm-bp-title') as HTMLInputElement | null;
  const bpNote = document.getElementById('sm-bp-note') as HTMLTextAreaElement | null;
  const bpAuthor = document.getElementById('sm-bp-author') as HTMLInputElement | null;
  const bpSeal = document.getElementById('sm-bp-seal') as HTMLInputElement | null;
  let bpStyle: BlueprintStyle = 'song';

  const getBpConfig = (): BlueprintConfig => ({
    style: bpStyle,
    title: bpTitle?.value || '五铺作双抄单下昂斗拱营造图',
    note: bpNote?.value || '',
    author: bpAuthor?.value || '天工匠作监制',
    sealText: bpSeal?.value || '天工营造',
    explodePct: Math.round(dougong.getExplode() * 100),
  });

  const refreshBp = () => {
    if (preview) renderBlueprint(preview, dougongCanvas, getBpConfig());
  };

  const openBpModal = () => {
    if (!modal) return;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    refreshBp();
  };

  const closeBpModal = () => {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  };

  document.getElementById('sm-open-export')?.addEventListener('click', openBpModal);
  document.getElementById('sm-btn-hero-export')?.addEventListener('click', openBpModal);
  document.getElementById('sm-footer-export')?.addEventListener('click', openBpModal);
  document.getElementById('sm-close-export')?.addEventListener('click', closeBpModal);
  document.getElementById('sm-cancel-export')?.addEventListener('click', closeBpModal);

  document.querySelectorAll<HTMLButtonElement>('[data-bp-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      bpStyle = btn.dataset.bpStyle as BlueprintStyle;
      document.querySelectorAll('[data-bp-style]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      refreshBp();
    });
  });

  [bpTitle, bpNote, bpAuthor, bpSeal].forEach((el) => el?.addEventListener('input', refreshBp));

  document.getElementById('sm-export-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    downloadBlueprintPng(dougongCanvas, getBpConfig());
    showToast('高清《营造法式》蓝图（2480×1754）已导出下载');
  });
}

const sunmaoModule: PavilionModule = {
  html: sunmaoHtml,
  css: sunmaoCss,
  mount: mountSunmao,
};

export default sunmaoModule;
