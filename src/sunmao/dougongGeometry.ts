/**
 * 宋式五铺作斗拱高精度 3D 实体几何与程序化古建木纹贴图工厂
 * 严格遵循《营造法式》：倒棱台覆斗 + 十字/顺身斗耳卯槽 + 三瓣卷杀曲拱 + 上下半搭掌刻口 + 批竹昂嘴
 */

import * as THREE from 'three';

export interface DougongPartSpec {
  id: string;
  name: string;
  layer: number; // 0 ~ 6 分层拆解层级
  desc: string;
  woodHex: string;
  radialDir?: [number, number]; // 拆解时的水平微展方向 (dx, dz)
}

export interface BuiltPartEntry {
  spec: DougongPartSpec;
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  baseWoodColors: THREE.Color[];
  edgeMaterials: THREE.LineBasicMaterial[];
}

export const DOUGONG_PARTS: DougongPartSpec[] = [
  {
    id: 'zhutou',
    name: '楠木圆立柱与馒头榫',
    layer: 0,
    desc: '石质柱础承托 24 棱圆立柱，柱顶微施卷杀并留出凸起十字「馒头阳榫」，直入栌斗底卯稳固柱头。',
    woodHex: '#6f361d',
  },
  {
    id: 'ludou',
    name: '栌斗（十字卯口坐斗）',
    layer: 1,
    desc: '全朵斗拱最底层硕大覆斗，下窄上宽呈倒棱台斗欹；顶部四隅立起斗耳，中间深切真实十字斗口，兼纳纵横双拱。',
    woodHex: '#944c26',
  },
  {
    id: 'nidaogong',
    name: '泥道拱（横向卷杀半搭掌）',
    layer: 2,
    desc: '横向正心第一道弓形拱，两端按宋式三瓣卷杀弧线上翘；中段上方真实凹切半搭掌卯口，与华拱十字扣合。',
    woodHex: '#ad6031',
  },
  {
    id: 'huagong1',
    name: '头跳华拱（纵向出跳半搭掌）',
    layer: 3,
    desc: '垂直屋檐向外悬挑的头跳华拱，两端具柔美卷杀弧线；中段下方真实凹切半搭掌刻口，严密骑扣于泥道拱之上。',
    woodHex: '#be6f39',
  },
  {
    id: 'sandou-l',
    name: '左散斗（顺身卯口）',
    layer: 4,
    desc: '坐落于泥道拱左端平头之上，倒棱台斗座与双斗耳围成顺身卯槽，承托上层横向慢拱。',
    woodHex: '#9d552c',
    radialDir: [-0.45, 0],
  },
  {
    id: 'sandou-r',
    name: '右散斗（顺身卯口）',
    layer: 4,
    desc: '坐落于泥道拱右端平头之上，与左散斗对称承托并分散上层长拱荷载。',
    woodHex: '#9d552c',
    radialDir: [0.45, 0],
  },
  {
    id: 'jiaohudou-f',
    name: '前交互斗（十字转接）',
    layer: 4,
    desc: '坐落于头跳华拱外挑前端，开十字斗口以承接斜挑下昂与外檐令拱，乃挑檐受力枢纽。',
    woodHex: '#a4592e',
    radialDir: [0, 0.45],
  },
  {
    id: 'jiaohudou-b',
    name: '后交互斗（内尾平衡）',
    layer: 4,
    desc: '坐落于华拱殿内后尾，借杠杆原理承接下昂内尾压力，平衡深远外檐自重。',
    woodHex: '#a4592e',
    radialDir: [0, -0.45],
  },
  {
    id: 'mangong',
    name: '横向慢拱（加长卷杀大拱）',
    layer: 5,
    desc: '横架于左右散斗之上的加长曲拱，两端深施三瓣卷杀，中段留出半搭掌凹口供下昂贯通。',
    woodHex: '#c87e42',
  },
  {
    id: 'xiaang',
    name: '宋式斜挑下昂（批竹昂嘴）',
    layer: 5,
    desc: '宋式斗拱精髓：斜置巨型杠杆木构件，前端锐削为「批竹昂嘴」下探托檐，后尾斜挑压于内梁之下。',
    woodHex: '#d58f4e',
  },
  {
    id: 'liaoyanfang',
    name: '齐心斗与撩檐大枋',
    layer: 6,
    desc: '顶层齐心斗与令拱托起横贯檐下的撩檐大枋，两端雕作燕尾榫头，直承飞椽与屋顶瓦重。',
    woodHex: '#dca15c',
  },
];

/** 纯算法生成高精细古建大木年轮纤维贴图（漫反射 + 凹凸贴图） */
export function createWoodTextures(): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // 温润灰白木纹基底（乘以材质 color 后适配任意红檀/金丝楠/花梨色）
  cCtx.fillStyle = '#e7dfd4';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.055) * 0.5 + Math.sin(y * 0.17 + 1.4) * 0.3 + Math.sin(y * 0.41) * 0.2;
    const tone = Math.round(218 + wave * 24);
    cCtx.fillStyle = `rgb(${tone}, ${tone - 6}, ${tone - 14})`;
    cCtx.fillRect(0, y, size, 2);

    const bTone = Math.round(128 + wave * 34);
    bCtx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
    bCtx.fillRect(0, y, size, 2);
  }

  // 细腻纵横木导管纹理
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % size;
    const y = (i * 53) % size;
    const w = 48 + ((i * 29) % 140);
    cCtx.fillStyle = i % 3 === 0 ? 'rgba(90, 56, 32, 0.08)' : 'rgba(255, 248, 236, 0.07)';
    cCtx.fillRect(x, y, w, 1.5);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(60,60,60,0.14)' : 'rgba(200,200,200,0.1)';
    bCtx.fillRect(x, y, w, 1.5);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { colorMap, bumpMap };
}

/** 构造真实倒棱台覆斗底座（上宽下收、带斗平与斗欹斜坡） */
function createFrustumGeometry(
  botW: number,
  botD: number,
  topW: number,
  topD: number,
  height: number
): THREE.BufferGeometry {
  const bw = botW / 2;
  const bd = botD / 2;
  const tw = topW / 2;
  const td = topD / 2;
  const h = height;

  // 8 个顶点（底部 y = 0，顶部 y = h）
  const p = [
    [-bw, 0, bd],  // 0 前下左
    [bw, 0, bd],   // 1 前下右
    [tw, h, td],   // 2 前上右
    [-tw, h, td],  // 3 前上左
    [-bw, 0, -bd], // 4 后下左
    [bw, 0, -bd],  // 5 后下右
    [tw, h, -td],  // 6 后上右
    [-tw, h, -td], // 7 后上左
  ];

  // 6 个四边形拆成 12 个严格外向逆时针三角形（独立顶点确保硬朗棱边法线）
  const quads: Array<[number, number, number, number]> = [
    [0, 1, 2, 3], // 前
    [5, 4, 7, 6], // 后
    [3, 2, 6, 7], // 顶
    [4, 5, 1, 0], // 底
    [1, 5, 6, 2], // 右
    [4, 0, 3, 7], // 左
  ];

  const positions: number[] = [];
  const uvs: number[] = [];

  for (const [a, b, c, d] of quads) {
    const tri = [p[a], p[b], p[c], p[a], p[c], p[d]];
    const uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ];
    for (let i = 0; i < 6; i++) {
      positions.push(tri[i][0], tri[i][1], tri[i][2]);
      uvs.push(uv[i][0], uv[i][1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构造带有精致倒角的 2D 挤出实木构件（居中沿 Z 轴挤出）
 */
function extrudeCentered(shape: THREE.Shape, depth: number, bevel = 0.025): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -(depth - bevel * 2) / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构造宋式带三瓣“卷杀”弧线 + 中央半搭掌凹口的真实曲拱 3D 实体
 * notchMode: 'top'（上凹槽，泥道拱/慢拱） | 'bottom'（下凹槽，头跳华拱）
 */
function createJuanshaGongGeometry(
  length: number,
  height: number,
  thickness: number,
  notchWidth: number,
  notchDepth: number,
  notchMode: 'top' | 'bottom'
): THREE.BufferGeometry {
  const hl = length / 2;
  const nhw = notchWidth / 2;
  const shape = new THREE.Shape();

  // 从左侧底面中段开始逆时针绘制带三瓣卷杀曲线的拱身轮廓
  if (notchMode === 'bottom') {
    // 底部中央向上真实凹切出半搭掌槽口（供下方泥道拱严丝合缝穿入）
    shape.moveTo(-hl, height * 0.6);
    // 左端三瓣卷杀柔和上翘曲线
    shape.bezierCurveTo(-hl * 0.88, height * 0.16, -hl * 0.62, 0, -hl * 0.44, 0);
    shape.lineTo(-nhw, 0);
    shape.lineTo(-nhw, notchDepth);
    shape.lineTo(nhw, notchDepth);
    shape.lineTo(nhw, 0);
    shape.lineTo(hl * 0.44, 0);
    // 右端三瓣卷杀对称上翘
    shape.bezierCurveTo(hl * 0.62, 0, hl * 0.88, height * 0.16, hl, height * 0.6);
    shape.lineTo(hl, height);
    shape.lineTo(-hl, height);
    shape.closePath();
  } else {
    // 顶部中央向下真实凹切出半搭掌槽口（承接上方华拱/下昂骑扣）
    shape.moveTo(-hl, height * 0.6);
    shape.bezierCurveTo(-hl * 0.88, height * 0.16, -hl * 0.62, 0, -hl * 0.44, 0);
    shape.lineTo(hl * 0.44, 0);
    shape.bezierCurveTo(hl * 0.62, 0, hl * 0.88, height * 0.16, hl, height * 0.6);
    shape.lineTo(hl, height);
    if (notchDepth > 0.001) {
      shape.lineTo(nhw, height);
      shape.lineTo(nhw, height - notchDepth);
      shape.lineTo(-nhw, height - notchDepth);
      shape.lineTo(-nhw, height);
    }
    shape.lineTo(-hl, height);
    shape.closePath();
  }

  return extrudeCentered(shape, thickness, 0.022);
}

/** 构造宋式斜挑下昂（带标志性前端“批竹昂嘴”尖锐斜削） */
function createXiaAngGeometry(thickness: number): THREE.BufferGeometry {
  // 在 XY 平面绘制昂的侧剖面（X 轴稍后旋转映射到 Z 轴出跳方向：+X 为外挑昂嘴，-X 为内尾）
  const shape = new THREE.Shape();
  // 后尾高、前嘴低，呈优雅斜杠杆形态，中段下方位于 y=0.63 以上完美跨过慢拱半搭掌
  shape.moveTo(-2.45, 1.04);
  shape.lineTo(2.15, 0.34);
  // 批竹昂嘴尖削下探
  shape.lineTo(3.22, -0.08);
  shape.quadraticCurveTo(2.96, 0.56, 2.52, 0.86);
  shape.lineTo(-2.45, 1.62);
  shape.closePath();

  const geo = extrudeCentered(shape, thickness, 0.022);
  // 将侧剖面沿 Y 轴转 -90° 使 +X 指向 +Z（外挑方向）
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/** 构造带真实倒棱台斗座与独立斗耳的完整宋式“斗”网格组 */
function addDouMeshes(
  addMesh: (geo: THREE.BufferGeometry, colorHex?: string, pos?: [number, number, number]) => void,
  cx: number,
  yBot: number,
  cz: number,
  width: number,
  depth: number,
  baseH: number,
  earH: number,
  slotType: 'cross' | 'x-slot' | 'z-slot',
  slotW: number,
  earHex: string
): void {
  // 1. 倒棱台覆斗底座（上宽下收，露出真实斗欹斜坡）
  const baseGeo = createFrustumGeometry(width * 0.68, depth * 0.68, width, depth, baseH);
  addMesh(baseGeo, undefined, [cx, yBot, cz]);

  const earY = yBot + baseH + earH / 2;
  if (slotType === 'cross') {
    const ew = (width - slotW) / 2;
    const ed = (depth - slotW) / 2;
    const ox = (slotW + ew) / 2;
    const oz = (slotW + ed) / 2;
    const earGeo = new THREE.BoxGeometry(ew, earH, ed);
    addMesh(earGeo, earHex, [cx - ox, earY, cz - oz]);
    addMesh(earGeo, earHex, [cx + ox, earY, cz - oz]);
    addMesh(earGeo, earHex, [cx - ox, earY, cz + oz]);
    addMesh(earGeo, earHex, [cx + ox, earY, cz + oz]);
  } else if (slotType === 'x-slot') {
    const ed = (depth - slotW) / 2;
    const oz = (slotW + ed) / 2;
    const earGeo = new THREE.BoxGeometry(width, earH, ed);
    addMesh(earGeo, earHex, [cx, earY, cz - oz]);
    addMesh(earGeo, earHex, [cx, earY, cz + oz]);
  } else {
    const ew = (width - slotW) / 2;
    const ox = (slotW + ew) / 2;
    const earGeo = new THREE.BoxGeometry(ew, earH, depth);
    addMesh(earGeo, earHex, [cx - ox, earY, cz]);
    addMesh(earGeo, earHex, [cx + ox, earY, cz]);
  }
}

/** 构造整朵 7 层 11 重宋式五铺作斗拱的真实 Three.js 网格集合 */
export function buildDougongModelGroups(
  colorMap: THREE.CanvasTexture,
  bumpMap: THREE.CanvasTexture
): BuiltPartEntry[] {
  const entries: BuiltPartEntry[] = [];
  const tenonHex = '#e0ab66'; // 切口阳榫浅木色，拆解时层次清晰
  const earHex = '#b36233';
  const stoneHex = '#59534c';

  for (const spec of DOUGONG_PARTS) {
    const group = new THREE.Group();
    group.name = spec.id;

    const materials: THREE.MeshStandardMaterial[] = [];
    const baseWoodColors: THREE.Color[] = [];
    const edgeMaterials: THREE.LineBasicMaterial[] = [];

    const addMesh = (
      geo: THREE.BufferGeometry,
      overrideHex?: string,
      pos: [number, number, number] = [0, 0, 0],
      rotY = 0
    ) => {
      const col = new THREE.Color(overrideHex ?? spec.woodHex);
      const mat = new THREE.MeshStandardMaterial({
        color: col.clone(),
        map: overrideHex === stoneHex ? null : colorMap,
        bumpMap: overrideHex === stoneHex ? null : bumpMap,
        bumpScale: 0.035,
        roughness: overrideHex === stoneHex ? 0.88 : 0.62,
        metalness: 0.06,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // 绑定精确建筑界画轮廓线（营造白描模式下丝滑显现）
      const edgesGeo = new THREE.EdgesGeometry(geo, 22);
      const edgeMat = new THREE.LineBasicMaterial({
        color: new THREE.Color('#2a180d'),
        transparent: true,
        opacity: 0.16,
      });
      const lines = new THREE.LineSegments(edgesGeo, edgeMat);
      mesh.add(lines);

      group.add(mesh);
      materials.push(mat);
      baseWoodColors.push(col);
      edgeMaterials.push(edgeMat);
    };

    // 按构件 ID 精密构建真实 3D 榫卯几何
    switch (spec.id) {
      case 'zhutou': {
        // 石质鼓形柱础
        addMesh(new THREE.CylinderGeometry(1.06, 1.24, 0.36, 24), stoneHex, [0, -3.22, 0]);
        // 楠木圆立柱身（上端微施卷杀收颈）
        addMesh(new THREE.CylinderGeometry(0.82, 0.87, 1.64, 24), undefined, [0, -2.22, 0]);
        // 柱顶清晰凸起的十字「馒头阳榫」
        addMesh(new THREE.BoxGeometry(0.92, 0.34, 0.34), tenonHex, [0, -1.23, 0]);
        addMesh(new THREE.BoxGeometry(0.34, 0.34, 0.92), tenonHex, [0, -1.23, 0]);
        break;
      }

      case 'ludou': {
        // 倒棱台覆斗坐斗 + 四隅独立斗耳形成深凹十字卯口（槽宽 0.64）
        addDouMeshes(addMesh, 0, -1.4, 0, 1.88, 1.88, 0.62, 0.44, 'cross', 0.64, earHex);
        break;
      }

      case 'nidaogong': {
        // 横向泥道拱：两端三瓣卷杀，中央上凹 0.35 半搭掌刻口
        const geo = createJuanshaGongGeometry(4.7, 0.7, 0.58, 0.62, 0.35, 'top');
        addMesh(geo, undefined, [0, -0.78, 0]);
        break;
      }

      case 'huagong1': {
        // 纵向头跳华拱：两端三瓣卷杀，中央下凹 0.35 半搭掌刻口（与泥道拱零穿模严密骑扣！）
        const geo = createJuanshaGongGeometry(4.5, 0.7, 0.58, 0.62, 0.35, 'bottom');
        addMesh(geo, undefined, [0, -0.78, 0], Math.PI / 2);
        break;
      }

      case 'sandou-l': {
        addDouMeshes(addMesh, -1.92, -0.08, 0, 0.86, 0.86, 0.34, 0.24, 'x-slot', 0.62, earHex);
        break;
      }

      case 'sandou-r': {
        addDouMeshes(addMesh, 1.92, -0.08, 0, 0.86, 0.86, 0.34, 0.24, 'x-slot', 0.62, earHex);
        break;
      }

      case 'jiaohudou-f': {
        addDouMeshes(addMesh, 0, -0.08, 1.84, 0.92, 0.92, 0.34, 0.24, 'cross', 0.62, earHex);
        break;
      }

      case 'jiaohudou-b': {
        addDouMeshes(addMesh, 0, -0.08, -1.84, 0.92, 0.92, 0.34, 0.24, 'z-slot', 0.62, earHex);
        break;
      }

      case 'mangong': {
        // 加长横向慢拱：架于左右散斗口底 y=0.26，中段上凹 0.35 供下昂贯通
        const geo = createJuanshaGongGeometry(6.2, 0.7, 0.58, 0.62, 0.35, 'top');
        addMesh(geo, undefined, [0, 0.26, 0]);
        break;
      }

      case 'xiaang': {
        // 宋式斜挑下昂：带前端批竹尖削昂嘴
        const geo = createXiaAngGeometry(0.56);
        addMesh(geo, undefined, [0, 0, 0]);
        break;
      }

      case 'liaoyanfang': {
        // 前交互斗上方齐心斗与外檐令拱 + 撩檐大枋 + 两端燕尾阳榫
        addDouMeshes(addMesh, 0, 0.68, 1.84, 0.84, 0.84, 0.3, 0.22, 'x-slot', 0.62, earHex);
        addDouMeshes(addMesh, -2.1, 0.68, 1.84, 0.74, 0.74, 0.3, 0.22, 'x-slot', 0.62, earHex);
        addDouMeshes(addMesh, 2.1, 0.68, 1.84, 0.74, 0.74, 0.3, 0.22, 'x-slot', 0.62, earHex);

        // 令拱承托撩檐大枋
        const lingGeo = createJuanshaGongGeometry(5.1, 0.52, 0.54, 0.01, 0, 'top');
        addMesh(lingGeo, undefined, [0, 0.98, 1.84]);

        // 顶层横贯撩檐大枋（底面 y=1.49 稳稳坐落于令拱顶面 y=1.50 之上）
        addMesh(new THREE.BoxGeometry(6.8, 0.66, 0.66), undefined, [0, 1.82, 1.84]);

        // 大枋左右两端精致梯形燕尾榫头
        const tailShape = new THREE.Shape();
        tailShape.moveTo(0, -0.16);
        tailShape.lineTo(0.38, -0.24);
        tailShape.lineTo(0.38, 0.24);
        tailShape.lineTo(0, 0.16);
        tailShape.closePath();
        const tailR = extrudeCentered(tailShape, 0.34, 0.015);
        addMesh(tailR, tenonHex, [3.4, 1.82, 1.84]);
        addMesh(tailR, tenonHex, [-3.4, 1.82, 1.84], Math.PI);
        break;
      }
    }

    entries.push({ spec, group, materials, baseWoodColors, edgeMaterials });
  }

  return entries;
}
