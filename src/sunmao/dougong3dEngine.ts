/**
 * 《天工榫卯》首屏真 WebGL 3D 宋式斗拱交互引擎（基于 Three.js 硬件深度缓冲与实时软阴影）
 * 特性：
 * 1. GPU 硬件 Z-Buffer 深度测试，彻底根除一切旋转穿模与遮挡错位
 * 2. OrbitControls 阻尼惯性 360° 自由环视（支持俯仰、滚轮缩放、自动优雅慢旋）
 * 3. 程序化古建木纹 PBR 材质 + PCFSoftShadowMap 实木投影 + 博物馆展台基座
 * 4. 7 层 11 重真榫卯逐层爆炸拆解 + 3D 空间朱砂虚线榫卯对位导轨
 * 5. 「暮阁烛影 ↔ 营造白描」全帧 100% 连续交叉淡化（含 3D 建筑界画墨线轮廓显现）
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { observeElementVisibility } from '../core/experience';
import { registerScopeCleanup } from '../core/lifecycle';
import { clamp, lerp } from '../core/theme';
import {
  buildDougongModelGroups,
  BuiltPartEntry,
  createWoodTextures,
  DOUGONG_PARTS,
} from './dougongGeometry';

export { DOUGONG_PARTS };
export type { DougongPartSpec } from './dougongGeometry';

const COLOR_BG_NIGHT = new THREE.Color('#150f0c');
const COLOR_BG_PAPER = new THREE.Color('#f4efe2');
const COLOR_PAPER_MESH = new THREE.Color('#f6f1e4');
const COLOR_EDGE_NIGHT = new THREE.Color('#2a170c');
const COLOR_EDGE_PAPER = new THREE.Color('#1e2626');
const COLOR_EDGE_SELECT_NIGHT = new THREE.Color('#ffd384');
const COLOR_EDGE_SELECT_PAPER = new THREE.Color('#b03226');
const COLOR_PEDESTAL_NIGHT = new THREE.Color('#1d1510');
const COLOR_PEDESTAL_PAPER = new THREE.Color('#ebe4d3');
const COLOR_SELECT_EMISSIVE = new THREE.Color('#b85d22');
const COLOR_BLACK = new THREE.Color('#000000');

export class Dougong3DEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private rootGroup: THREE.Group;
  private parts: BuiltPartEntry[] = [];
  private guideLines: THREE.Line[] = [];
  private guideMat: THREE.LineDashedMaterial;
  private gridHelper: THREE.GridHelper;
  private pedestalMat: THREE.MeshStandardMaterial;

  // 三点博物馆光照系统
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private candleLight: THREE.PointLight;
  private rimLight: THREE.DirectionalLight;

  private explode = 0.22;
  private targetExplode = 0.22;
  private themeMix = 0; // 0 = 暮阁烛影, 1 = 营造白描
  private selectedPartId: string | null = null;
  private autoRotate = true;
  private isVisible = true;
  private rafId: number | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // 1. 初始化抗锯齿 + 软阴影 + 可导出截图的 WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // 允许高清古建营造蓝图直接无损截取当前 3D 视角
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // 2. 创建场景与雾化景深
    this.scene = new THREE.Scene();
    this.scene.background = COLOR_BG_NIGHT.clone();

    // 3. 创建透视相机与阻尼 OrbitControls 轨道控制器
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(460, rect.height || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 120);
    this.camera.position.set(8.8, 4.6, 10.2);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.minPolarAngle = Math.PI * 0.08;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.85;
    this.setCameraTargetForViewport(w);

    // 4. 博物馆级三点动态布光
    this.hemiLight = new THREE.HemisphereLight('#ffe6c4', '#2a1810', 0.68);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff1d8', 1.85);
    this.keyLight.position.set(8, 13, 9);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 36;
    const d = 8.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0008;
    this.scene.add(this.keyLight);

    // 暖烛微光（营造「暮阁烛影」温润殿堂氛围）
    this.candleLight = new THREE.PointLight('#ff9a42', 12, 22, 1.5);
    this.candleLight.position.set(-4.5, 1.2, 5.2);
    this.scene.add(this.candleLight);

    // 侧后冷轮廓补光，凸显木构倒角立体棱线
    this.rimLight = new THREE.DirectionalLight('#7ea8c9', 0.75);
    this.rimLight.position.set(-9, 6, -8);
    this.scene.add(this.rimLight);

    // 5. 博物馆圆形典藏展台（接收真实柔和阴影）+ 营造白描辅助坐标网
    this.pedestalMat = new THREE.MeshStandardMaterial({
      color: COLOR_PEDESTAL_NIGHT.clone(),
      roughness: 0.9,
      metalness: 0.04,
    });
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, 0.28, 64), this.pedestalMat);
    pedestal.position.y = -3.55;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    this.gridHelper = new THREE.GridHelper(18, 24, '#6e7b78', '#b5b0a2');
    this.gridHelper.position.y = -3.4;
    const gridMat = this.gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0;
    this.scene.add(this.gridHelper);

    // 6. 构建高精度宋式五铺作 3D 斗拱木构群组
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    const { colorMap, bumpMap } = createWoodTextures();
    this.parts = buildDougongModelGroups(colorMap, bumpMap);
    for (const entry of this.parts) {
      this.rootGroup.add(entry.group);
    }

    // 7. 构建 3D 空间朱砂虚线榫卯对位导轨（主轴 + 左右散斗轴 + 前交互斗轴）
    this.guideMat = new THREE.LineDashedMaterial({
      color: new THREE.Color('#c84735'),
      dashSize: 0.22,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.35,
    });
    const axes: Array<[number, number, number, number]> = [
      [0, 0, -3.2, 4.8],
      [-1.92, 0, -0.8, 3.6],
      [1.92, 0, -0.8, 3.6],
      [0, 1.84, -0.8, 4.4],
    ];
    for (const [ax, az, y1, y2] of axes) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ax, y1, az),
        new THREE.Vector3(ax, y2, az),
      ]);
      const line = new THREE.Line(geo, this.guideMat);
      line.computeLineDistances();
      this.rootGroup.add(line);
      this.guideLines.push(line);
    }

    this.resize();
    window.addEventListener('resize', this.resize);
    observeElementVisibility(this.canvas, (vis) => {
      this.isVisible = vis;
    });
    this.applyPartTransforms();
    this.applyThemeVisuals();

    registerScopeCleanup(() => {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      window.removeEventListener('resize', this.resize);
      this.controls.dispose();
      this.renderer.dispose();
    });
  }

  public start(): void {
    if (this.rafId !== null) return;
    const loop = (now: number) => {
      if (this.isVisible) {
        this.update(now);
        this.renderer.render(this.scene, this.camera);
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public setThemeMix(mix: number): void {
    this.themeMix = clamp(mix, 0, 1);
    this.applyThemeVisuals();
  }

  public setExplode(val: number): void {
    this.targetExplode = clamp(val, 0, 1);
  }

  public getExplode(): number {
    return this.targetExplode;
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
  }

  public isAutoRotate(): boolean {
    return this.autoRotate;
  }

  public setSelectedPart(id: string | null): void {
    this.selectedPartId = id;
    this.applyThemeVisuals();
  }

  public resetView(): void {
    this.camera.position.set(8.8, 4.6, 10.2);
    this.setCameraTargetForViewport(this.canvas.clientWidth || window.innerWidth);
    this.controls.update();
  }

  private setCameraTargetForViewport(width: number): void {
    // 宽屏下模型略向右偏移，优雅避开左侧古建说明铭牌
    const offsetX = width > 1020 ? -1.45 : 0;
    this.controls.target.set(offsetX, -0.35, 0.3);
  }

  private resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(460, Math.floor(rect.height));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.setCameraTargetForViewport(w);
  };

  private update(now: number): void {
    this.controls.update();

    // 平滑推进逐层爆炸拆解动画
    const diff = this.targetExplode - this.explode;
    if (Math.abs(diff) > 0.0005) {
      this.explode = lerp(this.explode, this.targetExplode, 0.12);
      this.applyPartTransforms();
    }

    // 暮阁烛影状态下柔和模拟摇曳烛光呼吸感
    const flicker = 0.92 + 0.08 * Math.sin(now * 0.0048) + 0.04 * Math.sin(now * 0.0113);
    this.candleLight.intensity = 12 * (1 - this.themeMix) * flicker;
  }

  /** 根据当前拆解度更新全部 7 层 11 重构件的 3D 空间位置与朱砂导轨透明度 */
  private applyPartTransforms(): void {
    const e = this.explode;
    for (const entry of this.parts) {
      // 按层级沿 +Y 垂直分离，同时下层柱头略微下沉保持画面构图居中
      const liftY = (entry.spec.layer - 2.35) * e * 0.72;
      const dx = (entry.spec.radialDir?.[0] ?? 0) * e;
      const dz = (entry.spec.radialDir?.[1] ?? 0) * e;
      entry.group.position.set(dx, liftY, dz);
    }

    const showGuides = e > 0.04;
    this.guideMat.opacity = showGuides ? clamp(e * 0.72, 0, 0.72) : 0;
    for (const line of this.guideLines) {
      line.visible = showGuides;
    }
  }

  /** 连续插值「暮阁烛影 ↔ 营造白描」全部材质、墨线、灯光、背景与构件选中高亮 */
  private applyThemeVisuals(): void {
    const m = this.themeMix;

    // 1. 场景背景与展台连续插值
    const bg = this.scene.background as THREE.Color;
    bg.copy(COLOR_BG_NIGHT).lerp(COLOR_BG_PAPER, m);
    this.pedestalMat.color.copy(COLOR_PEDESTAL_NIGHT).lerp(COLOR_PEDESTAL_PAPER, m);

    const gridMat = this.gridHelper.material as THREE.Material;
    gridMat.opacity = m * 0.38;

    // 2. 灯光在暖烛立体投影与素雅宣纸白描均匀漫光之间平滑过渡
    this.hemiLight.intensity = lerp(0.68, 1.35, m);
    this.keyLight.intensity = lerp(1.85, 0.92, m);
    this.rimLight.intensity = lerp(0.75, 0.25, m);

    // 3. 每个木构件材质与 3D 建筑界画墨线同步淡化 + 选中高亮聚焦
    const hasSelection = this.selectedPartId !== null;
    for (const entry of this.parts) {
      const isSelected = hasSelection && entry.spec.id === this.selectedPartId;
      const isDimmed = hasSelection && !isSelected;

      entry.materials.forEach((mat, idx) => {
        const baseWood = entry.baseWoodColors[idx];
        mat.color.copy(baseWood).lerp(COLOR_PAPER_MESH, m * 0.94);
        mat.roughness = lerp(0.62, 0.96, m);
        mat.bumpScale = lerp(0.035, 0.002, m);

        if (isSelected) {
          mat.emissive.copy(COLOR_SELECT_EMISSIVE);
          mat.emissiveIntensity = lerp(0.32, 0.16, m);
        } else {
          mat.emissive.copy(COLOR_BLACK);
          mat.emissiveIntensity = 0;
        }

        // 未选中构件在聚焦时半透明退隐，方便透视内部卯槽与半搭掌咬合
        mat.transparent = isDimmed;
        mat.opacity = isDimmed ? 0.22 : 1;
        mat.depthWrite = !isDimmed;
      });

      entry.edgeMaterials.forEach((edgeMat) => {
        const normalCol = COLOR_EDGE_NIGHT.clone().lerp(COLOR_EDGE_PAPER, m);
        const selCol = COLOR_EDGE_SELECT_NIGHT.clone().lerp(COLOR_EDGE_SELECT_PAPER, m);
        edgeMat.color.copy(isSelected ? selCol : normalCol);
        edgeMat.opacity = isDimmed
          ? lerp(0.06, 0.18, m)
          : isSelected
            ? 0.96
            : lerp(0.18, 0.88, m);
      });
    }
  }
}
