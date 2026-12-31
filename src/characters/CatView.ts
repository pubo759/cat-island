import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import type { CatManifest } from './CatManifest';
import type { CatPose } from './CatModel';

/** 角色包缺失时的兜底原点，与早期手绘版本保持一致 */
const FALLBACK_ORIGIN_Y = 0.82;
/** 兜底脚印比例 */
const FALLBACK_FOOTPRINT_RATIO = 0.3;

/**
 * 猫咪渲染层。
 *
 * 只负责"长什么样"：图集帧、锚点、深度排序。
 * 不读取输入、不计算位置、不决定该播哪个动作——那些属于 CatModel 与动作状态机。
 * 这样动画的播放权只在一个地方，不会出现两处同时驱动同一具身体。
 */
export class CatView {
  readonly sprite: Phaser.GameObjects.Sprite;

  private readonly manifest: CatManifest | null;

  constructor(scene: Phaser.Scene, x: number, y: number, manifest: CatManifest | null) {
    this.manifest = manifest;

    if (manifest) {
      this.sprite = scene.add.sprite(x, y, TextureKeys.CAT_ATLAS, 0);
      // 锚点由 manifest 给出：脚底对齐世界坐标，换帧不会上下抖动
      this.sprite.setOrigin(manifest.anchor.x, manifest.anchor.y);
      this.sprite.setScale(manifest.scale);
    } else {
      this.sprite = scene.add.sprite(x, y, TextureKeys.CAT);
      this.sprite.setOrigin(0.5, FALLBACK_ORIGIN_Y);
    }

    // 出生朝向只影响深度排序，动画由状态机在构造后立刻播放
    this.sprite.setDepth(y);
  }

  /** 脚印半宽/半高（世界像素），供移动逻辑留出边界余量 */
  get footprint(): { x: number; y: number } {
    if (this.manifest) return this.manifest.footprint;
    return {
      x: this.sprite.displayWidth * FALLBACK_FOOTPRINT_RATIO,
      y: this.sprite.displayHeight * FALLBACK_FOOTPRINT_RATIO
    };
  }

  /** 位置与绘制顺序同步 */
  sync(pose: CatPose): void {
    this.sprite.setPosition(pose.x, pose.y);
    this.syncDepth();
  }

  /**
   * 播放指定动画。
   * 第二个参数为 true：同一动画正在播放时不重头开始，
   * 因此状态机可以放心地每帧调用，不会把动画卡在第一帧。
   */
  play(animKey: string): void {
    if (!this.manifest) return;
    this.sprite.play(animKey, true);
  }

  /** 俯视角常用做法：按 y 值决定绘制顺序，实现前后遮挡 */
  private syncDepth(): void {
    this.sprite.setDepth(this.sprite.y);
  }
}
