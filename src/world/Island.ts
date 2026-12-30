import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/GameConfig';

/**
 * 岛屿地形。
 *
 * 当前阶段只有草地底图与随机装饰，用于验证世界范围、相机跟随与遮挡排序。
 * 后续加入地块、建筑、可交互物时，在这里扩展而不是塞进场景。
 */
export class Island {
  readonly bounds: Phaser.Geom.Rectangle;
  private readonly ground: Phaser.GameObjects.TileSprite;
  private readonly decorations: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.bounds = new Phaser.Geom.Rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 用 TileSprite 铺底，比铺满独立精灵省显存与绘制调用
    this.ground = scene.add
      .tileSprite(0, 0, WORLD_WIDTH, WORLD_HEIGHT, TextureKeys.GRASS)
      .setOrigin(0, 0);
    this.ground.setDepth(-1000);

    this.scatterDecorations(scene);
  }

  /**
   * 撒装饰物。用固定种子的伪随机，保证每次刷新画面一致，
   * 避免存档位置与视觉环境对不上。
   */
  private scatterDecorations(scene: Phaser.Scene): void {
    let seed = 20260101;
    const rand = (): number => {
      // 线性同余，够用且不引入依赖
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };

    const kinds = [TextureKeys.FLOWER_PINK, TextureKeys.FLOWER_YELLOW, TextureKeys.ROCK];
    // 数量按世界面积等比放大，地图横向加宽后草地密度保持不变
    const count = 135;

    for (let i = 0; i < count; i++) {
      const key = kinds[Math.floor(rand() * kinds.length)];
      const x = 80 + rand() * (WORLD_WIDTH - 160);
      const y = 80 + rand() * (WORLD_HEIGHT - 160);

      const item = scene.add.image(x, y, key);
      item.setOrigin(0.5, 0.8);
      item.setDepth(y);
      const scale = 0.8 + rand() * 0.5;
      item.setScale(scale);
      this.decorations.push(item);
    }
  }

  destroy(): void {
    this.ground.destroy();
    this.decorations.forEach((d) => d.destroy());
    this.decorations.length = 0;
  }
}
