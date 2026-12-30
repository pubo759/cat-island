import Phaser from 'phaser';
import type { MoveVector } from '../input/InputManager';
import { CatModel } from './CatModel';
import { CatView } from './CatView';
import { registerCatAnimations } from './CatAnimations';
import { readCatManifest, type CatDirection } from './CatManifest';

/**
 * 玩家角色（小猫）。
 *
 * 门面类：对外 API 与拆层前一致（sprite / x / y / direction / move），
 * 场景与相机不需要任何改动。内部三层：
 * - CatManifest：角色包数据（帧规格、动画表、锚点、脚印）
 * - CatModel：在哪、朝哪边（位置、朝向、边界夹取）
 * - CatView：长什么样（图集帧、动画、绘制顺序）
 */
export class Cat {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly view: CatView;
  private readonly model: CatModel;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: 1 | -1 = 1) {
    const manifest = readCatManifest(scene);
    if (manifest) registerCatAnimations(scene, manifest);

    // 存档只记左右朝向，出生时按左右落到四方向之一
    const direction: CatDirection = facing === -1 ? 'left' : 'right';

    this.view = new CatView(scene, x, y, direction, manifest);
    this.sprite = this.view.sprite;
    this.model = new CatModel(x, y, facing, this.view.footprint, direction);
  }

  get x(): number {
    return this.model.x;
  }

  get y(): number {
    return this.model.y;
  }

  get direction(): 1 | -1 {
    return this.model.facing;
  }

  /**
   * 按方向向量移动，并限制在世界边界内。
   * 零向量表示停在原地，此时只切换回待机动画，不改位置。
   * @param dir 归一化方向
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: MoveVector, dtSeconds: number, bounds: Phaser.Geom.Rectangle): void {
    const moving = dir.x !== 0 || dir.y !== 0;

    if (moving) {
      this.model.move(dir, dtSeconds, bounds);
      this.view.sync(this.model);
    }

    this.view.setMotion(moving, this.model.direction);
  }
}
