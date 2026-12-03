/**
 * 纯算法 2D 梯度噪声与分形布朗运动（fBm / Ridged）模块
 * 用于生成具有北宋山水峰峦俊拔起伏特征的连续高程场与烟岚肌理
 */

export class FractalNoise {
  private perm: Uint8Array;

  constructor(seed = 1086) {
    this.perm = new Uint8Array(512);
    this.reseed(seed);
  }

  /** 使用线性同余伪随机重置置换表，支持「另起新峰」 */
  public reseed(seed: number): void {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      p[i] = i;
    }
    let state = (seed >>> 0) || 1;
    for (let i = 255; i > 0; i--) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const j = state % (i + 1);
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
    }
  }

  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  private grad(hash: number, x: number, y: number): number {
    const h = hash & 7;
    const u = h < 4 ? x : y;
    const v = h < 4 ? y : x;
    return ((h & 1) !== 0 ? -u : u) + ((h & 2) !== 0 ? -2.0 * v : 2.0 * v);
  }

  /** 2D 经典梯度噪声，返回值近似位于 [-1, 1] */
  public noise2D(x: number, y: number): number {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = this.fade(xf);
    const v = this.fade(yf);

    const aa = this.perm[this.perm[X] + Y];
    const ab = this.perm[this.perm[X] + Y + 1];
    const ba = this.perm[this.perm[X + 1] + Y];
    const bb = this.perm[this.perm[X + 1] + Y + 1];

    const x1 = this.lerp(this.grad(aa, xf, yf), this.grad(ba, xf - 1, yf), u);
    const x2 = this.lerp(this.grad(ab, xf, yf - 1), this.grad(bb, xf - 1, yf - 1), u);
    return this.lerp(x1, x2, v) * 0.45;
  }

  /** 标准分形布朗运动（适合云雾与平缓丘壑） */
  public fbm(x: number, y: number, octaves = 4, lacunarity = 2.05, gain = 0.52): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * this.noise2D(x * freq, y * freq);
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return sum / norm;
  }

  /** 山脊褶皱分形（Ridged Multifractal），塑造青绿山水峭拔峰峦 */
  public ridgedFbm(x: number, y: number, octaves = 5): number {
    let sum = 0;
    let amp = 0.56;
    let freq = 1;
    let weight = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      let n = 1 - Math.abs(this.noise2D(x * freq, y * freq) * 1.45);
      n = Math.max(0, n);
      n = n * n * weight;
      weight = Math.min(1, Math.max(0.25, n * 1.6));
      sum += n * amp;
      norm += amp;
      freq *= 2.12;
      amp *= 0.48;
    }
    return sum / norm;
  }
}
