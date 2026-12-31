/**
 * 资源路径与键名集中管理。
 *
 * 所有纹理键、外部资源路径、存储键都从这里取，禁止在场景里写字符串字面量。
 * 地图纹理与占位猫由 BootScene 用代码生成；角色动作图集由 CatPack 按角色包配置加载，
 * 键名带角色包 id 命名空间，不在这里登记。
 */

/** 纹理键。与文件路径解耦，方便后续替换资源。 */
export const TextureKeys = {
  GRASS: 'tex.grass',
  FLOWER_PINK: 'tex.flowerPink',
  FLOWER_YELLOW: 'tex.flowerYellow',
  ROCK: 'tex.rock',
  /** 角色包没有任何可用素材时的占位猫 */
  CAT: 'tex.cat'
} as const;

export type TextureKey = (typeof TextureKeys)[keyof typeof TextureKeys];

/**
 * 外部资源清单：纹理键 -> 文件路径。
 * 角色动作图集不走这里（由 CatPack 单独管理），其余散图在此登记。
 */
export const AssetPaths: Record<string, string> = {};

/** 本地存储键 */
export const StorageKeys = {
  PLAYER: 'catisland.player.v1'
} as const;
