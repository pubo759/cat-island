import Phaser from 'phaser';
import type { MoveVector } from '../input/InputManager';
import { CatModel } from './CatModel';
import { CatView } from './CatView';
import type { CatDirection, CatState } from './CatState';
import {
  CatAnimationController,
  type CatAnimationEvents,
  type CatAnimationInfo,
  type CatMode
} from './CatAnimationController';
import { AUTONOMOUS_BEHAVIOR, CatBehaviorController } from './CatBehaviorController';
import { getDefaultCatPack, type CatPack } from './pack/CatPack';
import { registerCatPack, type CatVisual } from './pack/CatPackLoader';

/**
 * 调试面板 / 验收脚本使用的窄接口。
 * 只暴露"看状态"和"手动指定动作"，不暴露位置与渲染细节。
 */
export interface CatDebugApi {
  /** 有素材的动作 */
  readonly availableStates: readonly CatState[];
  readonly info: CatAnimationInfo;
  has(state: CatState): boolean;
  /** 手动指定动作（会自动进入测试模式）；素材缺失返回 false */
  play(state: CatState): boolean;
  setMode(mode: CatMode): void;
  togglePause(): void;
  replay(): void;
  step(delta: number): void;
  setSpeed(speed: number): void;
  /** 跳过随机等待，立刻让自主行为做一次决策（正常模式下有效） */
  forceAutonomous(): CatState | null;
}

/**
 * 玩家角色（小猫）。
 *
 * 门面类：对外 API 与拆层前一致（sprite / x / y / direction / move），
 * 场景与相机不需要任何改动。内部各层各管一件事：
 * - CatPack：角色外观数据与动画配置（帧率、循环、帧尺寸规则）
 * - CatModel：在哪、朝哪边（位置、朝向、边界夹取）
 * - CatView：长什么样（图集帧、脚底锚点、翻转、绘制顺序）
 * - CatAnimationController：动作怎么管（移动 / 姿态 / 短暂动作 / 播放 / 模式）
 * - CatFramePlayer：第几帧（暂停、逐帧、变速）
 * - CatBehaviorController：没人管的时候自己找事做（自主行为）
 *
 * 外观数据只通过 CatPack 进入，状态管理与行为逻辑都不认识具体某只猫。
 */
export class Cat {
  readonly sprite: Phaser.GameObjects.Sprite;
  /** 角色包 id（唯一），供角色切换与存档使用 */
  readonly packId: string;
  /** 角色包显示名 */
  readonly packName: string;
  /** 调试入口，供动作面板与自动化验收使用 */
  readonly debug: CatDebugApi;

  private readonly view: CatView;
  private readonly model: CatModel;
  private readonly animation: CatAnimationController;
  private readonly behavior: CatBehaviorController;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    facing: 1 | -1 = 1,
    pack: CatPack = getDefaultCatPack(),
    events: CatAnimationEvents = {}
  ) {
    const visual: CatVisual = registerCatPack(scene, pack);
    this.packId = pack.id;
    this.packName = pack.name;

    // 存档只记左右朝向，出生时按左右落到四方向之一
    const direction: CatDirection = facing === -1 ? 'left' : 'right';

    this.view = new CatView(scene, x, y, visual);
    this.sprite = this.view.sprite;
    this.model = new CatModel(x, y, facing, this.view.footprint, direction);
    this.animation = new CatAnimationController(this.view, visual, events);
    // 自主行为只在真的有素材的动作里挑
    this.behavior = new CatBehaviorController(
      AUTONOMOUS_BEHAVIOR.filter((state) => visual.actions[state] !== undefined)
    );

    const animation = this.animation;
    const behavior = this.behavior;
    this.debug = {
      get availableStates() {
        return animation.availableStates;
      },
      get info() {
        return animation.info;
      },
      has: (state) => animation.has(state),
      play: (state) => animation.setManualAction(state),
      setMode: (mode) => animation.setMode(mode),
      togglePause: () => animation.togglePause(),
      replay: () => animation.replay(),
      step: (delta) => animation.stepFrame(delta),
      setSpeed: (speed) => animation.setSpeed(speed),
      forceAutonomous: () => {
        if (!animation.canScheduleAutonomous) return null;
        const decision = behavior.forceDecision(animation.baseState);
        if (decision === null) return null;
        return animation.requestAutonomous(decision) ? decision : null;
      }
    };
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
  get state(): CatState {
    return this.animation.state;
  }

  /** 调试用：动作 + 当前帧，例如 `walk · 3/8` */
  get debugLabel(): string {
    const info = this.animation.info;
    return `${info.state} · ${info.frame}/${info.totalFrames}`;
  }

  /**
   * 每帧驱动：移动 → 自主行为 → 帧推进。
   * 零向量表示玩家没有操作：此时不改动位置，自主行为才有机会接管。
   * @param dir 归一化方向
   * @param dtSeconds 帧间隔（秒）
   * @param bounds 世界边界
   */
  move(dir: MoveVector, dtSeconds: number, bounds: Phaser.Geom.Rectangle): void {
    const moving = dir.x !== 0 || dir.y !== 0;

    if (moving) {
      const wasStill = this.animation.movement === 'still';
      this.model.move(dir, dtSeconds, bounds);
      // 玩家输入优先：取消自主行为、取消短暂动作、立即进入移动
      this.animation.setMovement('moving');
      if (wasStill) this.behavior.notifyInput();
    } else {
      this.animation.setMovement('still');
      if (this.animation.canScheduleAutonomous) {
        const decision = this.behavior.update(dtSeconds, this.animation.baseState);
        if (decision !== null) this.animation.requestAutonomous(decision);
      }
    }

    // 位置、深度、翻转每帧同步一次，与动作切换解耦，不会因为换动作而跳动
    this.view.sync(this.model);
    this.animation.update(dtSeconds);
  }
}
