import { CAT_SPEED } from '../config/GameConfig';
import type { CatDirection } from './CatManifest';

/** 世界边界。只取四个边值，因此 Phaser.Geom.Rectangle 可直接传入。 */
export interface CatBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** 角色姿态：模型对外暴露的全部状态。 */
export interface CatPose {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
}

/** 水平方向判定阈值：小于该值视为没有横向位移，避免静止时来回翻面 */
const FACING_THRESHOLD = 0.01;

/**
 * 猫咪移动逻辑（纯逻辑层）。
 *
 * 刻意不引用任何 Phaser 游戏对象：这里只计算"应该在哪、朝哪边"，
 * 贴图与翻转交给 CatView。这样后续接入四方向动画、寻路或服务器同步时，
 * 都可以只改这一层而不牵动渲染。
 */
export class CatModel implements CatPose {
  private _x: number;
  private _y: number;
  private _facing: 1 | -1;
  private _direction: CatDirection;

  /** 移动时留出的边距（世界像素），由角色的脚印尺寸决定 */
  private readonly marginX: number;
  private readonly marginY: number;
  private readonly speed: number;

  constructor(
    x: number,
    y: number,
    facing: 1 | -1,
    footprint: { x: number; y: number },
    direction: CatDirection = 'down',
    speed: number = CAT_SPEED
  ) {
    this._x = x;
    this._y = y;
    this._facing = facing;
    this._direction = direction;
    this.marginX = footprint.x;
    this.marginY = footprint.y;
    this.speed = speed;
  }

  get x(): number {
    return this._x;
  }

  get y(): number {
    return this._y;
  }

  get facing(): 1 | -1 {
    return this._facing;
  }

  /** 四方向朝向，用于选择图集里对应的方向行 */
  get direction(): CatDirection {
    return this._direction;
  }

  /**
   * 按方向向量移动一帧，并夹取在世界边界内。
   * @param dir 归一化方向，零向量表示静止
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: { x: number; y: number }, dtSeconds: number, bounds: CatBounds): void {
    if (dir.x === 0 && dir.y === 0) return;

    this._x = clamp(this._x + dir.x * this.speed * dtSeconds, bounds.left + this.marginX, bounds.right - this.marginX);
    this._y = clamp(this._y + dir.y * this.speed * dtSeconds, bounds.top + this.marginY, bounds.bottom - this.marginY);

    if (dir.x > FACING_THRESHOLD) this._facing = 1;
    else if (dir.x < -FACING_THRESHOLD) this._facing = -1;

    // 以位移较大的轴决定朝向：横向优先，避免斜向移动时方向反复跳变
    if (Math.abs(dir.x) > Math.abs(dir.y)) this._direction = dir.x > 0 ? 'right' : 'left';
    else this._direction = dir.y > 0 ? 'down' : 'up';
  }
}

/** 与 Phaser.Math.Clamp 完全一致的取值逻辑，保持本文件不依赖引擎 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
