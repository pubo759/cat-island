import Phaser from 'phaser';
import { SceneKeys, Palette } from '../config/GameConfig';
import { AssetPaths } from '../config/Assets';

/**
 * 预加载场景。
 *
 * 本阶段 AssetPaths 为空，所以这里会直接跳到主场景。
 * 保留该场景是为了后续加入真实美术资源时不用改流程：
 * 只需在 config/Assets.ts 登记路径，加载与进度条逻辑已经就位。
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.PRELOAD);
  }

  preload(): void {
    const entries = Object.entries(AssetPaths);
    if (entries.length === 0) {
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

    entries.forEach(([key, path]) => {
      this.load.image(key, path);
    });
  }

  create(): void {
    this.scene.start(SceneKeys.ISLAND);
  }
}
