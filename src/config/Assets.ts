/**
 * 资源路径与键名集中管理。
 *
 * 所有纹理键、外部资源路径、存储键都从这里取，禁止在场景里写字符串字面量。
 * 本阶段不加载任何外部美术资源，纹理全部由 BootScene 用代码生成，
 * 因此 AssetPaths 暂时为空；后续加入真实资源时只需在这里登记。
 */

/** 纹理键。与文件路径解耦，方便后续替换资源。 */
export const TextureKeys = {
  GRASS: 'tex.grass',
  FLOWER_PINK: 'tex.flowerPink',
  FLOWER_YELLOW: 'tex.flowerYellow',
  ROCK: 'tex.rock',
  CAT: 'tex.cat'
} as const;

export type TextureKey = (typeof TextureKeys)[keyof typeof TextureKeys];

/**
 * 外部资源清单：纹理键 -> 文件路径。
 * 本阶段为空对象，PreloadScene 会跳过加载直接进入游戏。
 */
export const AssetPaths: Record<string, string> = {};

/** 本地存储键 */
export const StorageKeys = {
  PLAYER: 'catisland.player.v1'
} as const;
