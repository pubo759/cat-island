/**
 * 全局游戏常量。
 * 数值集中定义，避免散落在各处的魔法数字。
 */

/** 设计分辨率：横屏，兼顾手机横屏与桌面浏览器 */
export const DESIGN_WIDTH = 1280;
export const DESIGN_HEIGHT = 720;

/**
 * 世界尺寸（世界坐标单位与设计像素一致）。
 * 横向加宽到 2400：横屏视野宽 1280，若世界仍为 1600 宽则镜头几乎没有左右行程，
 * 看不到"跟随"效果，也会显得地图过小。
 */
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1600;

/** 场景键 */
export const SceneKeys = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  ISLAND: 'IslandScene'
} as const;

/**
 * 调色板：治愈系低饱和配色。
 * 用数值而不是字符串，方便直接喂给 Phaser 的绘图 API。
 */
export const Palette = {
  background: 0x2b3a32,
  grassBase: 0x8fd3a8,
  grassDark: 0x7cc496,
  grassLight: 0xa8dfba,
  flowerPink: 0xf2b8c6,
  flowerYellow: 0xf7e2a3,
  rock: 0xb9b0a3,
  wood: 0xc9a778,
  ink: 0x33443b,
  cream: 0xfff6e5
} as const;

/** 角色移动速度（世界像素/秒） */
export const CAT_SPEED = 180;
