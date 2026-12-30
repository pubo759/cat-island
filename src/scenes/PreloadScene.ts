import Phaser from 'phaser';
import { SceneKeys, Palette } from '../config/GameConfig';
import { AssetPaths, CatAssets, TextureKeys } from '../config/Assets';
import { readCatManifest } from '../characters/CatManifest';

/**
 * 预加载场景。
 *
 * 两件事：
 * 1. 按 BootScene 取到的角色包 manifest 切图集（帧规格完全由数据决定）
 * 2. 加载 AssetPaths 里登记的其他散图
 *
 * 两者都没有时直接进主场景，不显示空进度条。
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    const manifest = readCatManifest(this);
    const entries = Object.entries(AssetPaths);

    if (!manifest && entries.length === 0) {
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

    if (manifest) {
      // 图集与 manifest 同目录，目录名由 manifestPath 推导，避免两处各写一遍
      const dir = CatAssets.manifestPath.slice(0, CatAssets.manifestPath.lastIndexOf('/') + 1);
      this.load.spritesheet(TextureKeys.CAT_ATLAS, dir + manifest.image, {
        frameWidth: manifest.frame.width,
        frameHeight: manifest.frame.height
      });
    }

    entries.forEach(([key, path]) => {
      this.load.image(key, path);
    });
  }

  create(): void {
    this.scene.start(SceneKeys.ISLAND);
  }
}
