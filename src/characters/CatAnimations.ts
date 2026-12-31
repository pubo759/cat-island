import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import { CAT_STATES, type CatDirection, type CatState } from './CatState';
import type { CatManifest } from './CatManifest';

/** 动画键统一由状态与方向拼出，避免散落的字符串字面量 */
export function catAnimKey(state: CatState, direction: CatDirection): string {
  return `cat.${state}.${direction}`;
}

/**
 * 按 manifest 批量注册动画。
 *
 * 帧号 = 方向行号 × 每行列数 + 动画起始列 + 帧序号，
 * 因此图集布局完全由数据描述，换角色不需要改代码。
 * 已存在的键直接跳过，场景重建时不会重复创建。
 */
export function registerCatAnimations(scene: Phaser.Scene, manifest: CatManifest): void {
  const { columns, rows } = manifest.frame;

  manifest.directions.forEach((direction, row) => {
    if (row >= rows) {
      console.warn(`[cat] manifest.directions 超出图集行数，忽略 ${direction}`);
      return;
    }

    CAT_STATES.forEach((state) => {
      const spec = manifest.animations[state];
      const key = catAnimKey(state, direction);
      if (scene.anims.exists(key)) return;

      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let i = 0; i < spec.count; i++) {
        frames.push({ key: TextureKeys.CAT_ATLAS, frame: row * columns + spec.start + i });
      }

      scene.anims.create({ key, frames, frameRate: spec.frameRate, repeat: spec.repeat });
    });
  });
}
