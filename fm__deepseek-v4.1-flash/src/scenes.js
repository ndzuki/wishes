import { clamp } from './artkit.js';
import { paintDawn } from './scenes/dawn.js';
import { paintBronze } from './scenes/bronze.js';
import { paintUnified } from './scenes/unified.js';
import { paintTang } from './scenes/tang.js';
import { paintSongYuan } from './scenes/songyuan.js';
import { paintVoyage } from './scenes/voyage.js';
import { paintToday } from './scenes/today.js';

const PAINTERS = [paintDawn, paintBronze, paintUnified, paintTang, paintSongYuan, paintVoyage, paintToday];

/**
 * 视口布局：桌面保留长卷全景，窄屏与竖屏把地平线抬高，给底部信息留出空间。
 */
export function sceneLayout(w, h) {
  // 矮横屏（如手机横放）走紧凑桌面构图，不能按窄屏手机处理，否则鹈鹕会被上边界裁掉。
  const shortLandscape = h <= 560 && w > h;
  const mobile = !shortLandscape && (w < 820 || w / h < 0.9);
  const horizon = h * (mobile ? 0.41 : 0.64);
  const ground = h * (mobile ? 0.5 : 0.76);
  const baseline = h * (mobile ? 0.505 : 0.805);
  const pelicanX = w * (mobile ? 0.565 : 0.585);
  const scale = mobile
    ? clamp(w / 560, 0.58, 0.86)
    : shortLandscape
      ? clamp(Math.min(w / 1480, h / 900), 0.6, 0.82)
      : clamp(Math.min(w / 1480, h / 900), 0.78, 1.18);
  return { mobile, shortLandscape, horizon, ground, baseline, pelicanX, scale };
}

export function paintScene(ctx, w, h, index, t, local, L) {
  const painter = PAINTERS[clamp(index, 0, PAINTERS.length - 1)];
  painter(ctx, w, h, t, local, L);
}

export const SCENE_COUNT = PAINTERS.length;
