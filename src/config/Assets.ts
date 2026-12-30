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
  CAT: 'tex.cat',
  /** 角色包图集（离线烘焙产物），帧布局由 manifest 描述 */
  CAT_ATLAS: 'tex.catAtlas'
} as const;

export type TextureKey = (typeof TextureKeys)[keyof typeof TextureKeys];

/**
 * 角色包资源。
 *
 * 路径一律写成相对页面的路径：dev 下是 `/`，GitHub Pages 下是 `/cat-island/`，
 * 两种情况都能被浏览器正确解析，不需要依赖构建时的 base。
 * 角色包结构固定为 <atlasDir>manifest.json + 图集图片，新增角色只需换目录。
 */
export const CatAssets = {
  /** manifest 在缓存里的键名 */
  manifestKey: 'cat.manifest',
  manifestPath: 'cats/default/manifest.json'
} as const;

/**
 * 外部资源清单：纹理键 -> 文件路径。
 * 角色包不走这里（由 CatAssets 单独管理），其余散图仍在此登记。
 */
export const AssetPaths: Record<string, string> = {};

/** 本地存储键 */
export const StorageKeys = {
  PLAYER: 'catisland.player.v1'
} as const;
