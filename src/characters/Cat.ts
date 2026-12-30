import Phaser from 'phaser';
import type { MoveVector } from '../input/InputManager';
import { CatModel } from './CatModel';
import { CatView } from './CatView';

/**
 * 玩家角色（小猫）。
 *
 * 门面类：对外 API 与拆层前完全一致（sprite / x / y / direction / move），
 * 场景与相机不需要任何改动。内部拆成两层：
 * - CatView：长什么样（贴图、翻转、绘制顺序）
 * - CatModel：在哪、朝哪边（位置、朝向、边界夹取）
 *
 * 这样后续把静态贴图换成四方向帧动画、或把移动换成寻路时，
 * 只需替换对应的一层。
 */
export class Cat {
  readonly sprite: Phaser.GameObjects.Image;
  private readonly view: CatView;
  private readonly model: CatModel;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: 1 | -1 = 1) {
    this.view = new CatView(scene, x, y, facing);
    this.sprite = this.view.sprite;
    this.model = new CatModel(x, y, facing, this.view.footprint);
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
   * @param dir 归一化方向，零向量表示静止
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: MoveVector, dtSeconds: number, bounds: Phaser.Geom.Rectangle): void {
    if (dir.x === 0 && dir.y === 0) return;

    this.model.move(dir, dtSeconds, bounds);
    this.view.sync(this.model);
  }
}
