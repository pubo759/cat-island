import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import { CAT_SPEED } from '../config/GameConfig';
import type { MoveVector } from '../input/InputManager';

/**
 * 玩家角色（小猫）。
 *
 * 只负责自身表现与移动，不读取输入、不操作相机，
 * 这样角色逻辑可以在不同场景中复用。
 */
export class Cat {
  readonly sprite: Phaser.GameObjects.Image;
  private facing: 1 | -1 = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: 1 | -1 = 1) {
    this.sprite = scene.add.image(x, y, TextureKeys.CAT);
    // 原点放在脚底偏下，让角色"站在"坐标点上，遮挡排序也按脚底算
    this.sprite.setOrigin(0.5, 0.82);
    this.applyFacing(facing);
    this.syncDepth();
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  get direction(): 1 | -1 {
    return this.facing;
  }

  /**
   * 按方向向量移动，并限制在世界边界内。
   * @param dir 归一化方向，零向量表示静止
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: MoveVector, dtSeconds: number, bounds: Phaser.Geom.Rectangle): void {
    if (dir.x === 0 && dir.y === 0) return;

    const nextX = this.sprite.x + dir.x * CAT_SPEED * dtSeconds;
    const nextY = this.sprite.y + dir.y * CAT_SPEED * dtSeconds;

    // 留出角色半身的边距，避免半个身子卡在世界外
    const marginX = this.sprite.displayWidth * 0.3;
    const marginY = this.sprite.displayHeight * 0.3;

    this.sprite.x = Phaser.Math.Clamp(nextX, bounds.left + marginX, bounds.right - marginX);
    this.sprite.y = Phaser.Math.Clamp(nextY, bounds.top + marginY, bounds.bottom - marginY);

    if (dir.x > 0.01) this.applyFacing(1);
    else if (dir.x < -0.01) this.applyFacing(-1);

    this.syncDepth();
  }

  private applyFacing(facing: 1 | -1): void {
    this.facing = facing;
    // 纹理默认朝右，朝左时水平翻转
    this.sprite.setFlipX(facing === -1);
  }

  /** 俯视角常用做法：按 y 值决定绘制顺序，实现前后遮挡 */
  private syncDepth(): void {
    this.sprite.setDepth(this.sprite.y);
  }
}
