import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import type { CatPose } from './CatModel';

/** 原点纵向比例：放在脚底偏下，角色"站"在坐标点上，遮挡也按脚底排序 */
const FOOT_ORIGIN_Y = 0.82;

/** 脚印比例：移动边距取角色显示尺寸的该比例，避免半个身子卡在世界外 */
const FOOTPRINT_RATIO = 0.3;

/**
 * 猫咪渲染层。
 *
 * 只负责"长什么样"：创建贴图、水平翻转、深度排序。
 * 不读取输入、不计算位置，位置一律由 CatModel 给出后同步过来。
 *
 * 当前阶段仍是单张静态贴图；接入动画后，这里会换成 Sprite 并按状态播放帧动画，
 * CatModel 与 Cat 的对外接口都不受影响。
 */
export class CatView {
  readonly sprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, facing: 1 | -1) {
    this.sprite = scene.add.image(x, y, TextureKeys.CAT);
    this.sprite.setOrigin(0.5, FOOT_ORIGIN_Y);
    this.applyFacing(facing);
    this.syncDepth();
  }

  /** 脚印半宽/半高（世界像素），供移动逻辑留出边界余量 */
  get footprint(): { x: number; y: number } {
    return {
      x: this.sprite.displayWidth * FOOTPRINT_RATIO,
      y: this.sprite.displayHeight * FOOTPRINT_RATIO
    };
  }

  /** 把模型姿态同步到贴图上：位置、翻转、绘制顺序 */
  sync(pose: CatPose): void {
    this.sprite.setPosition(pose.x, pose.y);
    this.applyFacing(pose.facing);
    this.syncDepth();
  }

  private applyFacing(facing: 1 | -1): void {
    // 纹理默认朝右，朝左时水平翻转
    this.sprite.setFlipX(facing === -1);
  }

  /** 俯视角常用做法：按 y 值决定绘制顺序，实现前后遮挡 */
  private syncDepth(): void {
    this.sprite.setDepth(this.sprite.y);
  }
}
