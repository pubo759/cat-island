import Phaser from 'phaser';
import { TextureKeys } from '../config/Assets';
import { catAnimKey } from './CatAnimations';
import type { CatDirection, CatManifest, CatState } from './CatManifest';
import type { CatPose } from './CatModel';

/** 角色包缺失时的兜底原点，与早期手绘版本保持一致 */
const FALLBACK_ORIGIN_Y = 0.82;
/** 兜底脚印比例 */
const FALLBACK_FOOTPRINT_RATIO = 0.3;

/**
 * 猫咪渲染层。
 *
 * 只负责"长什么样"：图集帧、方向行、动画播放、深度排序。
 * 不读取输入、不计算位置，姿态一律由 CatModel 给出。
 *
 * 帧动画来自角色包（public/cats/<id>/），换绑定或换角色只需替换素材包；
 * 素材包不可用时会退回 BootScene 生成的占位纹理，游戏仍可运行。
 */
export class CatView {
  readonly sprite: Phaser.GameObjects.Sprite;

  private readonly manifest: CatManifest | null;
  /** 当前播放的状态与方向，用于避免每帧重复调用 play() */
  private state: CatState | null = null;
  private direction: CatDirection;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    direction: CatDirection,
    manifest: CatManifest | null
  ) {
    this.manifest = manifest;
    this.direction = direction;

    if (manifest) {
      this.sprite = scene.add.sprite(x, y, TextureKeys.CAT_ATLAS, 0);
      // 锚点由 manifest 给出：脚底对齐世界坐标，换帧不会上下抖动
      this.sprite.setOrigin(manifest.anchor.x, manifest.anchor.y);
      this.sprite.setScale(manifest.scale);
    } else {
      this.sprite = scene.add.sprite(x, y, TextureKeys.CAT);
      this.sprite.setOrigin(0.5, FALLBACK_ORIGIN_Y);
    }

    this.syncDepth();
  }

  /** 脚印半宽/半高（世界像素），供移动逻辑留出边界余量 */
  get footprint(): { x: number; y: number } {
    if (this.manifest) return this.manifest.footprint;
    return {
      x: this.sprite.displayWidth * FALLBACK_FOOTPRINT_RATIO,
      y: this.sprite.displayHeight * FALLBACK_FOOTPRINT_RATIO
    };
  }

  /** 位置与绘制顺序同步。朝向由 setMotion 处理，不在这里翻转贴图。 */
  sync(pose: CatPose): void {
    this.sprite.setPosition(pose.x, pose.y);
    this.syncDepth();
  }

  /**
   * 按移动状态切换动画。
   * 状态没变化时直接返回，否则每帧调用 play() 会让动画卡在第一帧。
   */
  setMotion(moving: boolean, direction: CatDirection): void {
    const state: CatState = moving ? 'walk' : 'idle';
    if (this.state === state && this.direction === direction) return;

    this.state = state;
    this.direction = direction;

    if (this.manifest) this.sprite.play(catAnimKey(state, direction), true);
  }

  /** 俯视角常用做法：按 y 值决定绘制顺序，实现前后遮挡 */
  private syncDepth(): void {
    this.sprite.setDepth(this.sprite.y);
  }
}
