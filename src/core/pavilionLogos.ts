/**
 * 万象格物总馆及四座分馆专属定制 SVG 徽标库（纯矢量零 ID 冲突）
 * 每枚分馆 Logo 均严格提炼自对应展馆首屏画面的核心视觉意象：
 * - 千峰青绿：层峦青绿山峰、暖金旭日、崖间银瀑与江面碧波
 * - 天工榫卯：宋式五铺作斗拱对称出跳、飞檐反翘与栌斗榫口
 * - 幽溟万米：深海舷窗、荧光水母与同心声呐扫描弧
 * - 微芒擒纵：黑曜玫瑰金表壳、微齿摆轮、三叉陀飞轮框架与中心鸽血红宝石轴承
 */

import type { PavilionKey } from './transition';

export const PAVILION_LOGO_SVG: Record<PavilionKey, string> = {
  hub: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="40" height="40" rx="9" fill="#141922" stroke="#cfa968" stroke-width="1.5"/>
    <rect x="5.5" y="5.5" width="33" height="33" rx="6" stroke="#cfa968" stroke-opacity="0.32" stroke-width="0.9"/>
    <circle cx="22" cy="22" r="11.5" stroke="#cfa968" stroke-opacity="0.55" stroke-width="1.1"/>
    <path d="M22 7.5 L25.6 18.4 L36.5 22 L25.6 25.6 L22 36.5 L18.4 25.6 L7.5 22 L18.4 18.4 Z" fill="#cfa968" fill-opacity="0.18" stroke="#e6c483" stroke-width="1.25" stroke-linejoin="round"/>
    <circle cx="22" cy="22" r="4.2" fill="#b4372a" stroke="#f5dfae" stroke-width="1.1"/>
    <circle cx="22" cy="22" r="1.4" fill="#fff4df"/>
  </svg>`,

  qinglv: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="40" height="40" rx="9" fill="#132b2c" stroke="#cfa968" stroke-width="1.5"/>
    <circle cx="30.5" cy="12.5" r="6.4" fill="#e8c37a" fill-opacity="0.18"/>
    <circle cx="30.5" cy="12.5" r="3.6" fill="#d9583b"/>
    <path d="M5.5 27.5 Q12 18 19 23.2 T33 19.5 L38.5 24.5 L38.5 31.5 L5.5 31.5 Z" fill="#2c7a78" fill-opacity="0.88"/>
    <path d="M5.5 31.5 L14.8 14.2 L23.2 26.8 L29.4 19.4 L38.5 30.2 L38.5 34.2 Q38.5 38.5 34.2 38.5 L9.8 38.5 Q5.5 38.5 5.5 34.2 Z" fill="#1c5c52"/>
    <path d="M14.8 14.2 L18.8 23.6 L15.6 26.2 L12.2 21.8 Z" fill="#63bfa6" fill-opacity="0.72"/>
    <path d="M29.4 19.4 L32.2 24.8 L29.5 26.5 L27.6 23.2 Z" fill="#52ab95" fill-opacity="0.62"/>
    <path d="M16.9 21 Q18 25.2 17.5 30.2" stroke="#e7faf4" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M9.5 33.4 Q15.8 31.7 22 33.4 T34.5 33.4" stroke="#e4c587" stroke-opacity="0.82" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M13 36.4 Q22 35.1 31 36.4" stroke="#7dd4be" stroke-opacity="0.58" stroke-width="1" stroke-linecap="round"/>
  </svg>`,

  sunmao: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="2" y="2" width="40" height="40" rx="9" fill="#1d130d" stroke="#d99b52" stroke-width="1.5"/>
    <path d="M6.2 11.8 Q22 15.2 37.8 11.8 L36.6 15.3 Q22 18.2 7.4 15.3 Z" fill="#ecc07b"/>
    <path d="M10.2 16.5 L14.4 16.5 L13.7 19.4 L10.9 19.4 Z" fill="#c98440"/>
    <path d="M19.8 17.2 L24.2 17.2 L23.6 19.8 L20.4 19.8 Z" fill="#c98440"/>
    <path d="M29.6 16.5 L33.8 16.5 L33.1 19.4 L30.3 19.4 Z" fill="#c98440"/>
    <path d="M8.8 20.2 L35.2 20.2 L33.6 23.6 L10.4 23.6 Z" fill="#e0aa60"/>
    <path d="M13 24.4 L31 24.4 L29.6 27.6 L14.4 27.6 Z" fill="#be783a"/>
    <path d="M15.4 28.4 L28.6 28.4 L26.3 34.4 L17.7 34.4 Z" fill="#d99b52"/>
    <rect x="20.4" y="28.4" width="3.2" height="2.7" rx="0.4" fill="#1d130d"/>
    <rect x="19" y="35.1" width="6" height="3.8" rx="0.8" fill="#8f5427"/>
    <path d="M12.5 22 L15.5 22 M28.5 22 L31.5 22" stroke="#1d130d" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>
  </svg>`,

  youming: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="22" cy="22" r="20" fill="#041524" stroke="#38d6e0" stroke-width="1.5"/>
    <circle cx="22" cy="22" r="15.8" stroke="#38d6e0" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="3.2 4.2"/>
    <path d="M11.8 20.6 C11.8 13.2 16.2 9.4 22 9.4 C27.8 9.4 32.2 13.2 32.2 20.6 C28.6 22.3 15.4 22.3 11.8 20.6 Z" fill="#38d6e0" fill-opacity="0.22" stroke="#6ef2fa" stroke-width="1.45"/>
    <path d="M15.8 19.6 C16.3 14.5 18.8 12.1 22 12.1 C25.2 12.1 27.7 14.5 28.2 19.6 C25.6 20.7 18.4 20.7 15.8 19.6 Z" fill="#7df6ff" fill-opacity="0.34"/>
    <path d="M17.8 14.2 Q22 11.8 26.2 14.2" stroke="#dafdff" stroke-opacity="0.88" stroke-width="1.15" stroke-linecap="round"/>
    <path d="M16.2 22 C15.2 26 17.6 29.2 16 33.4" stroke="#53e3ee" stroke-opacity="0.82" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M20.2 22.4 C19.4 27 21.4 30.8 20.4 35.6" stroke="#7ef6ff" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M24.2 22.4 C25.2 26.8 23.2 30.8 24.4 35.2" stroke="#7ef6ff" stroke-width="1.35" stroke-linecap="round"/>
    <path d="M27.8 22 C28.8 25.8 26.8 29 28.2 33" stroke="#53e3ee" stroke-opacity="0.82" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="11.2" cy="13.5" r="1.2" fill="#8df8ff"/>
    <circle cx="33.4" cy="16.2" r="1.05" fill="#8df8ff" fill-opacity="0.82"/>
    <circle cx="31.8" cy="30.6" r="1.1" fill="#38d6e0" fill-opacity="0.85"/>
  </svg>`,

  qinzong: `<svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <circle cx="22" cy="22" r="20" fill="#0b0d13" stroke="#d8b06a" stroke-width="1.5"/>
    <circle cx="22" cy="22" r="16.8" stroke="#d8b06a" stroke-opacity="0.35" stroke-width="0.9"/>
    <path d="M22 4.8 L22 7.6 M22 36.4 L22 39.2 M4.8 22 L7.6 22 M36.4 22 L39.2 22" stroke="#e8c888" stroke-width="1.35" stroke-linecap="round"/>
    <circle cx="22" cy="22" r="13.2" stroke="#d8b06a" stroke-opacity="0.68" stroke-width="1.9" stroke-dasharray="1.9 2.7"/>
    <circle cx="22" cy="22" r="11.4" stroke="#e4c27f" stroke-width="1.35"/>
    <path d="M22 10.8 L22 17.2 M12.3 27.6 L17.8 24.4 M31.7 27.6 L26.2 24.4" stroke="#d8b06a" stroke-width="1.55" stroke-linecap="round"/>
    <circle cx="22" cy="22" r="5" fill="#171a24" stroke="#eccd8e" stroke-width="1.35"/>
    <circle cx="22" cy="22" r="2.6" fill="#d92b3a"/>
    <circle cx="21.1" cy="21.1" r="0.85" fill="#ffc2c7"/>
  </svg>`,
};

/** 将浏览器标签页图标（Favicon）实时同步为当前展馆的专属纯矢量 SVG 徽标 */
export function syncPavilionFavicon(key: PavilionKey): void {
  const svg = PAVILION_LOGO_SVG[key];
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  let link = document.getElementById('pavilion-favicon') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = 'pavilion-favicon';
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    document.head.appendChild(link);
  }
  link.href = dataUri;
}
