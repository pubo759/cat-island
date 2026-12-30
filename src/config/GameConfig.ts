/**
 * 全局游戏常量。
 * 数值集中定义，避免散落在各处的魔法数字。
 */

/** 设计分辨率：竖屏，兼顾手机与桌面浏览器 */
export const DESIGN_WIDTH = 720;
export const DESIGN_HEIGHT = 1280;

/** 世界尺寸（世界坐标单位与设计像素一致） */
export const WORLD_WIDTH = 1600;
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
