import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import type { CatPose } from './CatModel';
import { CAT_STATES } from './CatState';
import type { CatActionVisual, CatVisual } from './pack/CatPackLoader';

/** 角色包缺失时的兜底原点，与早期手绘版本保持一致 */
const FALLBACK_ORIGIN_Y = 0.82;
/** 兜底脚印比例 */
const FALLBACK_FOOTPRINT_RATIO = 0.3;

/**
 * 猫咪渲染层。
 *
 * 只负责"长什么样"：用哪张图集、锚点、缩放、翻转、深度排序。
 * 不读取输入、不计算位置、不决定该播哪个动作——那些属于 CatModel 与动作状态管理。
 *
 * 帧的推进由 CatFramePlayer 决定，这里只做"显示第几帧"，
 * 所以暂停、逐帧、变速都不需要碰渲染代码。
 *
 * 锚点统一按"脚底对齐世界坐标"计算：originY = 脚底基准线 / 该动作的真实帧高，
 * 所以即使某个动作的帧尺寸与别的动作不同，切换时脚底也不会漂移。
 */
export class CatView {
  readonly sprite: Phaser.GameObjects.Sprite;

  private readonly visual: CatVisual;
  /** 朝向该侧时需要水平翻转（美术默认朝向的相反侧） */
  private readonly flipWhenFacing: 1 | -1;
  private currentAction: CatActionVisual | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, visual: CatVisual) {
    this.visual = visual;
    this.flipWhenFacing = visual.pack.artFacing === 'left' ? 1 : -1;

    const first = visual.actions.idle ?? firstAction(visual);
    if (first) {
      this.sprite = scene.add.sprite(x, y, first.textureKey, '0');
      this.currentAction = first;
      this.applyAnchor(first);
    } else {
      // 一张图集都没有：退回程序化占位纹理（默认朝右）
      this.sprite = scene.add.sprite(x, y, TextureKeys.CAT);
      this.sprite.setOrigin(0.5, FALLBACK_ORIGIN_Y);
    }

    this.sprite.setScale(visual.pack.scale);
    this.sprite.setDepth(y);
  }

  /** 脚印半宽/半高（世界像素），供移动逻辑留出边界余量 */
  get footprint(): { x: number; y: number } {
    if (firstAction(this.visual)) return this.visual.pack.footprint;
    return {
      x: this.sprite.displayWidth * FALLBACK_FOOTPRINT_RATIO,
      y: this.sprite.displayHeight * FALLBACK_FOOTPRINT_RATIO
    };
  }

  /** 位置、绘制顺序与左右翻转同步 */
  sync(pose: CatPose): void {
    this.sprite.setPosition(pose.x, pose.y);
    this.sprite.setDepth(pose.y);
    this.sprite.setFlipX(pose.facing === this.flipWhenFacing);
  }

  /**
   * 显示某个动作的第 frame 帧（0 基）。
   * 动作切换时同步纹理与锚点；帧号越界会被夹取到该动作的合法范围。
   */
  showFrame(action: CatActionVisual, frame: number): void {
    if (this.currentAction !== action) {
      this.currentAction = action;
      this.sprite.setTexture(action.textureKey);
      this.applyAnchor(action);
    }
    const index = Math.min(Math.max(Math.trunc(frame), 0), Math.max(0, action.frames - 1));
    this.sprite.setFrame(String(index));
  }

  private applyAnchor(action: CatActionVisual): void {
    this.sprite.setOrigin(0.5, this.visual.pack.footBaselineY / action.frameHeight);
  }
}

function firstAction(visual: CatVisual): CatActionVisual | null {
  for (const state of CAT_STATES) {
    const action = visual.actions[state];
    if (action) return action;
  }
  return null;
}
