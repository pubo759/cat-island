import Phaser from 'phaser';
import { SceneKeys, Palette } from '../config/GameConfig';
import { AssetPaths } from '../config/Assets';
import { CAT_STATES } from '../characters/CatState';
import { listCatPacks } from '../characters/pack/CatPack';
import { preloadCatPack, resolveActionUrl } from '../characters/pack/CatPackLoader';

/**
 * 预加载场景。
 *
 * 只做一件事：把角色包里"确实存在"的动作图集排进加载队列。
 * 素材缺失的动作会被跳过，游戏照常启动；没有任何外部资源时不走进度条。
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    const packs = listCatPacks();
    const hasPackSheets = packs.some((pack) =>
      CAT_STATES.some((state) => resolveActionUrl(pack, state) !== null)
    );
    const entries = Object.entries(AssetPaths);

    if (!hasPackSheets && entries.length === 0) {
      // 没有任何外部资源，不走进度条，避免出现一闪而过的空框
      return;
    }

    // 设计宽度随屏幕比例变化，进度条按运行时尺寸居中
    const designWidth = this.scale.width;
    const designHeight = this.scale.height;

    const barWidth = designWidth * 0.62;
    const barHeight = 12;
    const left = (designWidth - barWidth) / 2;
    const centerY = designHeight / 2;

    this.add.rectangle(designWidth / 2, centerY, barWidth, barHeight, Palette.ink, 0.25);
    const bar = this.add
      .rectangle(left, centerY, 0, barHeight, Palette.cream, 1)
      .setOrigin(0, 0.5);

    this.add
      .text(designWidth / 2, centerY - 34, '正在加载…', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '22px',
        color: '#fff6e5'
      })
      .setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      bar.width = barWidth * value;
    });

    packs.forEach((pack) => preloadCatPack(this, pack));

    entries.forEach(([key, path]) => {
      this.load.image(key, path);
    });
  }

  create(): void {
    this.scene.start(SceneKeys.ISLAND);
  }
}
