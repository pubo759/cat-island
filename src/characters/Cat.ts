import Phaser from 'phaser';
import type { MoveVector } from '../input/InputManager';
import { CatModel } from './CatModel';
import { CatView } from './CatView';
import { registerCatAnimations } from './CatAnimations';
import { readCatManifest } from './CatManifest';
import type { CatDirection } from './CatState';
import { CatAnimationController } from './CatAnimationController';
import { CatBehaviorController } from './CatBehaviorController';

/**
 * 玩家角色（小猫）。
 *
 * 门面类：对外 API 与拆层前一致（sprite / x / y / direction / move），
 * 场景与相机不需要任何改动。内部四层各管一件事：
 * - CatManifest：角色包数据（帧规格、动画表、锚点、脚印）
 * - CatModel：在哪、朝哪边（位置、朝向、边界夹取）
 * - CatView：长什么样（图集帧、锚点、绘制顺序）
 * - CatAnimationController：现在该做什么（状态机 + 唯一动画入口）
 * - CatBehaviorController：没人管的时候自己找事做（自主行为）
 */
export class Cat {
  readonly sprite: Phaser.GameObjects.Sprite;

  private readonly view: CatView;
  private readonly model: CatModel;
  private readonly animation: CatAnimationController;
  private readonly behavior: CatBehaviorController;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: 1 | -1 = 1) {
    const manifest = readCatManifest(scene);
    if (manifest) registerCatAnimations(scene, manifest);

    // 存档只记左右朝向，出生时按左右落到四方向之一
    const direction: CatDirection = facing === -1 ? 'left' : 'right';

    this.view = new CatView(scene, x, y, manifest);
    this.sprite = this.view.sprite;
    this.model = new CatModel(x, y, facing, this.view.footprint, direction);
    this.animation = new CatAnimationController(this.view, manifest, direction);
    this.behavior = new CatBehaviorController();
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

  /** 当前动作状态，供调试与后续玩法（如抚摸、喂食）查询 */
  get state(): string {
    return this.animation.state;
  }

  /**
   * 每帧驱动：移动 → 自主行为 → 状态计时。
   * 零向量表示玩家没有操作，此时不会改动位置，只把 walk 收回 idle。
   * @param dir 归一化方向
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: MoveVector, dtSeconds: number, bounds: Phaser.Geom.Rectangle): void {
    const moving = dir.x !== 0 || dir.y !== 0;

    if (moving) {
      this.model.move(dir, dtSeconds, bounds);
      this.view.sync(this.model);
      this.animation.setDirection(this.model.direction);
      this.animation.request('walk', 'input');
    } else if (this.animation.state === 'walk') {
      // 松手当帧回到待机
      this.animation.request('idle', 'input');
    }

    const decision = this.behavior.update(dtSeconds, this.animation.state);
    if (decision && this.animation.request(decision, 'behavior')) {
      this.behavior.notifyStarted(decision);
    }

    this.animation.update(dtSeconds);
  }
}
