/// <reference types="vite/client" />
import Phaser from 'phaser';
import { CAT_STATES, type CatState } from '../CatState';
import { catAnimKey, catTextureKey } from '../CatAnimations';
import type { CatPack } from './CatPack';

/**
 * 构建期收集全部角色动作图集。
 *
 * 用 glob 而不是逐个 import：某个动作的素材缺失时不会让构建失败，
 * 只是不在结果里出现，运行期按"这个动作没有素材"安全跳过。
 */
const SHEET_MODULES = import.meta.glob('../../../assets/cats/*/*/*.png', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>;

/** 项目根相对路径（例如 `assets/cats/orange_tabby/idle/cat_idle.png`）-> 可直接加载的 URL */
const SHEET_URLS = new Map<string, string>(
  Object.entries(SHEET_MODULES).map(([key, url]) => [key.replace(/^(\.\.\/)+/, ''), url])
);

/** 某个动作的图集地址；未登记或文件不存在时返回 null */
export function resolveActionUrl(pack: CatPack, state: CatState): string | null {
  const spec = pack.actions[state];
  if (!spec) return null;
  return SHEET_URLS.get(`${pack.root}/${spec.file}`) ?? null;
}

/** 一个动作在运行期的帧信息。帧尺寸来自真实图片，不来自配置 */
export interface CatActionVisual {
  readonly state: CatState;
  readonly textureKey: string;
  readonly animKey: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly frames: number;
  readonly frameRate: number;
  readonly loop: boolean;
}

/** 角色最终的外观描述：哪些动作真的有素材、各自的帧尺寸 */
export interface CatVisual {
  readonly pack: CatPack;
  readonly actions: Readonly<Partial<Record<CatState, CatActionVisual>>>;
}

/**
 * 把角色包里"确实存在"的图集排进加载队列。
 * @returns 排入的文件数，0 表示没有任何外部素材
 */
export function preloadCatPack(scene: Phaser.Scene, pack: CatPack): number {
  let queued = 0;
  for (const state of CAT_STATES) {
    const url = resolveActionUrl(pack, state);
    if (!url) continue;
    scene.load.image(catTextureKey(pack.id, state), url);
    queued++;
  }
  return queued;
}

/**
 * 按真实图片尺寸切帧并注册动画。
 *
 * 幂等：帧与动画已存在时跳过，场景重建不会重复创建。
 * 任何一步不满足（图片没加载、尺寸除不尽、帧数超出图集）都只警告并跳过该动作，
 * 其余动作照常工作。
 */
export function registerCatPack(scene: Phaser.Scene, pack: CatPack): CatVisual {
  const actions: Partial<Record<CatState, CatActionVisual>> = {};

  for (const state of CAT_STATES) {
    const spec = pack.actions[state];
    if (!spec) continue;

    const textureKey = catTextureKey(pack.id, state);
    if (!scene.textures.exists(textureKey)) {
      console.warn(`[cat] ${pack.id}/${state} 的图集没有加载，跳过该动作`);
      continue;
    }

    const texture = scene.textures.get(textureKey);
    const source = texture.getSourceImage();
    const frameWidth = source.width / spec.columns;
    const frameHeight = source.height / spec.rows;

    if (!Number.isInteger(frameWidth) || !Number.isInteger(frameHeight)) {
      console.warn(
        `[cat] ${pack.id}/${state} 图集 ${source.width}×${source.height} 无法被 ${spec.columns}×${spec.rows} 整除，跳过该动作`
      );
      continue;
    }
    if (spec.frames > spec.columns * spec.rows) {
      console.warn(`[cat] ${pack.id}/${state} 配置的帧数 ${spec.frames} 超出图集容量，跳过该动作`);
      continue;
    }
    if (pack.footBaselineY > frameHeight) {
      console.warn(`[cat] ${pack.id}/${state} 脚底基准线 ${pack.footBaselineY} 超出帧高 ${frameHeight}，跳过该动作`);
      continue;
    }

    for (let i = 0; i < spec.frames; i++) {
      const frameName = String(i);
      if (texture.has(frameName)) continue;
      const column = i % spec.columns;
      const row = Math.floor(i / spec.columns);
      texture.add(frameName, 0, column * frameWidth, row * frameHeight, frameWidth, frameHeight);
    }
    // 像素美术必须用最近邻采样，否则缩放时会被插值糊掉
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

    const animKey = catAnimKey(pack.id, state);
    if (!scene.anims.exists(animKey)) {
      scene.anims.create({
        key: animKey,
        frames: Array.from({ length: spec.frames }, (_, i) => ({ key: textureKey, frame: String(i) })),
        frameRate: spec.frameRate,
        repeat: spec.loop ? -1 : 0
      });
    }

    actions[state] = {
      state,
      textureKey,
      animKey,
      frameWidth,
      frameHeight,
      frames: spec.frames,
      frameRate: spec.frameRate,
      loop: spec.loop
    };
  }

  return { pack, actions };
}
