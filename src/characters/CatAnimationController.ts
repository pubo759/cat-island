import {
  CAT_STATE_CONFIG,
  CAT_STATES,
  POSE_TO_STATE,
  stateToPose,
  type CatPose,
  type CatState
} from './CatState';
import { CatFramePlayer, type CatFrameSnapshot } from './CatFramePlayer';
import type { BehaviorBase } from './CatBehaviorController';
import type { CatView } from './CatView';
import type { CatActionVisual, CatVisual } from './pack/CatPackLoader';

/** 当前移动状态：只表示"玩家是否在推摇杆/按键"，与姿态无关 */
export type CatMovement = 'still' | 'moving';

/** 是否处于手动测试模式 */
export type CatMode = 'normal' | 'test';

/** 供调试面板与测试脚本读取的完整快照 */
export interface CatAnimationInfo {
  readonly state: CatState;
  readonly label: string;
  /** 1 基帧号，0 表示没有素材 */
  readonly frame: number;
  readonly totalFrames: number;
  readonly frameRate: number;
  readonly speed: number;
  readonly loop: boolean;
  readonly paused: boolean;
  readonly mode: CatMode;
  readonly pose: CatPose;
  readonly movement: CatMovement;
  /** 正在播放的短暂动作；没有则为 null */
  readonly transient: CatState | null;
}

export interface CatAnimationEvents {
  /** 短暂动作（洗脸/伸懒腰/起身）按配置播完 */
  onTransientComplete?: (state: CatState) => void;
}

/** 被移动打断的手动动作：连同暂停状态一起保存 */
interface ManualSuspension {
  readonly frame: CatFrameSnapshot;
  readonly paused: boolean;
}

/**
 * 动作状态管理。
 *
 * 五件事分开记录，互不覆盖，新增动作不需要改结构：
 * 1. movement：玩家是否在移动（输入驱动）
 * 2. pose：身体姿态 stand / sit / lie / sleep（可长期保持）
 * 3. transient：正在播放的短暂动作 groom / stretch / get_up
 * 4. playback：播放中 / 暂停 + 速度（调试面板控制）
 * 5. mode：正常模式 / 测试模式（测试模式暂停自主调度）
 *
 * 当前播哪个动作由 resolveState() 按优先级推导，永远只有一个结果：
 * 移动 > 测试模式手动指定 > 短暂动作 > 姿态。
 * 这样不存在"多个布尔量互相打架"，也不会出现动画被重复重置。
 */
export class CatAnimationController {
  private readonly view: CatView;
  private readonly actions: Readonly<Partial<Record<CatState, CatActionVisual>>>;
  private readonly events: CatAnimationEvents;
  private readonly player = new CatFramePlayer();

  private _movement: CatMovement = 'still';
  private _pose: CatPose = 'stand';
  private _transient: CatState | null = null;
  /** 短暂动作结束后要回到的姿态（洗脸 -> 恢复原来的坐姿） */
  private _transientReturn: CatPose = 'stand';
  private _mode: CatMode = 'normal';
  private _paused = false;
  private _speed = 1;
  /** 测试模式下手动指定的动作；null 表示没有手动指定 */
  private _manual: CatState | null = null;
  private _suspended: ManualSuspension | null = null;
  /** 移动前的暂停状态：移动时帧号要继续推进，松手后还原 */
  private _pausedBeforeMove = false;
  /** 当前真正在显示的动作 */
  private _shown: CatState = 'idle';

  constructor(view: CatView, visual: CatVisual, events: CatAnimationEvents = {}) {
    this.view = view;
    this.actions = visual.actions;
    this.events = events;

    this._shown = this.resolveState();
    const action = this.actions[this._shown];
    if (action) {
      this.player.play(this._shown, action);
      this.view.showFrame(action, 0);
    }
  }

  get state(): CatState {
    return this._shown;
  }

  get mode(): CatMode {
    return this._mode;
  }

  get movement(): CatMovement {
    return this._movement;
  }

  get pose(): CatPose {
    return this._pose;
  }

  get transient(): CatState | null {
    return this._transient;
  }

  get speed(): number {
    return this._speed;
  }

  get paused(): boolean {
    return this._paused;
  }

  /** 当前姿态对应的基础动作，作为自主行为调度的输入 */
  get baseState(): BehaviorBase {
    return POSE_TO_STATE[this._pose] as BehaviorBase;
  }

  /** 自主行为是否可以推进：正常模式 + 没有移动 + 没有短暂动作在播 */
  get canScheduleAutonomous(): boolean {
    return this._mode === 'normal' && this._movement === 'still' && this._transient === null;
  }

  get info(): CatAnimationInfo {
    const config = CAT_STATE_CONFIG[this._shown];
    const action = this.actions[this._shown];
    return {
      state: this._shown,
      label: config.label,
      frame: this.player.totalFrames > 0 ? this.player.frame + 1 : 0,
      totalFrames: this.player.totalFrames,
      frameRate: action?.frameRate ?? 0,
      speed: this._speed,
      loop: config.kind === 'loop',
      paused: this._paused,
      mode: this._mode,
      pose: this._pose,
      movement: this._movement,
      transient: this._transient
    };
  }

  /** 这个动作有没有素材 */
  has(state: CatState): boolean {
    return this.actions[state] !== undefined;
  }

  /** 有素材的动作列表（调试面板据此显示可用/不可用） */
  get availableStates(): readonly CatState[] {
    return CAT_STATES.filter((state) => this.has(state));
  }

  /**
   * 玩家输入驱动的移动状态切换。
   * 一旦开始移动：取消短暂动作与自主姿态，立即切到 walk（有起身素材时先播起身）。
   * 手动指定动作在测试模式下被挂起，停止移动后原样恢复。
   */
  setMovement(next: CatMovement): void {
    if (this._movement === next) return;
    this._movement = next;

    if (next === 'moving') {
      this._transient = null;
      const leavingPose = this._pose === 'sit' || this._pose === 'lie';
      if (this._mode === 'test' && this._manual !== null) {
        this._suspended = { frame: this.player.snapshot(), paused: this._paused };
      }
      this._pausedBeforeMove = this._paused;
      this._pose = 'stand';
      // 帧号推进要在移动时继续，所以暂停只对手动动作保留
      this._paused = false;
      if (leavingPose && this.startGetUp()) return;
      this.applyState();
      return;
    }

    this._paused = this._pausedBeforeMove;
    this.applyState();
  }

  /**
   * 自主行为申请执行某个动作。
   * 只有正常模式下、没有移动、没有短暂动作在播时才接受。
   * @returns 是否真的执行了
   */
  requestAutonomous(state: CatState): boolean {
    if (!this.canScheduleAutonomous) return false;
    const action = this.actions[state];
    if (!action) return false;

    const pose = stateToPose(state);
    if (pose !== null) {
      // 姿态动作：直接换姿态，坐下/趴下会停在最后一帧
      this._pose = pose;
      this.applyState();
      return true;
    }

    // 短暂动作：记住返回姿态，播完自动回去
    this._transient = state;
    this._transientReturn = this._pose;
    this._shown = state;
    this.player.play(state, action);
    this.view.showFrame(action, 0);
    return true;
  }

  /** 每帧推进帧号（暂停时只重新贴图，不推进） */
  update(dtSeconds: number): void {
    if (!this._paused) {
      const finished = this.player.advance(dtSeconds, this._speed);
      if (finished) this.onTransientFinished();
    }

    const action = this.actions[this._shown];
    if (action) this.view.showFrame(action, this.player.frame);
  }

  // ---- 调试面板 / 测试模式 API ----

  /** 切换模式。退出测试模式时把当前动作折算成一个合法姿态，交回自主逻辑 */
  setMode(mode: CatMode): void {
    if (this._mode === mode) return;
    this._mode = mode;

    if (mode === 'normal') {
      const pose = stateToPose(this._shown);
      if (pose !== null) this._pose = pose;
      // 手动动作 / 被挂起的手动动作全部丢弃，短暂动作也一并结束
      this._manual = null;
      this._suspended = null;
      this._transient = null;
      this._paused = false;
      this.applyState();
      return;
    }

    this._manual = null;
  }

  /**
   * 手动指定一个动作（测试模式）。
   * 传入已存在的动作会立即生效；重复指定同一动作也会从头重播。
   * @returns 素材缺失时为 false，调用方据此提示"不可用"
   */
  setManualAction(state: CatState): boolean {
    const action = this.actions[state];
    if (!action) return false;

    this._mode = 'test';
    this._manual = state;
    this._suspended = null;
    this._transient = null;

    const pose = stateToPose(state);
    if (pose !== null) this._pose = pose;

    // 强制从头播；移动中输入仍然优先（此时会显示 walk，松手后再回到手动动作）
    this.applyState(true);
    return true;
  }

  /** 播放 / 暂停。已经播完的动作再按播放等于重播 */
  togglePause(): void {
    this.ensureTestMode();
    if (this._paused && this.player.finished) {
      this.replay();
      return;
    }
    this._paused = !this._paused;
  }

  /** 重播当前动作 */
  replay(): void {
    this.ensureTestMode();
    this.applyState(true);
    this._paused = false;
  }

  /** 逐帧检查：自动暂停后前后翻帧 */
  stepFrame(delta: number): void {
    this.ensureTestMode();
    this._paused = true;
    this.player.step(delta);
  }

  setSpeed(speed: number): void {
    if (!Number.isFinite(speed) || speed <= 0) return;
    this._speed = speed;
  }

  /** 播放控制都在测试模式下进行，避免被自主行为覆盖 */
  private ensureTestMode(): void {
    if (this._mode === 'test') return;
    this._mode = 'test';
  }

  // ---- 内部 ----

  /** 当前该显示哪个动作（唯一的推导入口） */
  private resolveState(): CatState {
    if (this._movement === 'moving') {
      if (this._transient === 'get_up' && this.actions.get_up) return 'get_up';
      if (this.actions.walk) return 'walk';
    }

    if (this._mode === 'test' && this._manual !== null && this.actions[this._manual]) {
      return this._manual;
    }

    if (this._transient !== null && this.actions[this._transient]) return this._transient;

    const posed = POSE_TO_STATE[this._pose];
    return this.actions[posed] ? posed : this.fallbackState();
  }

  /**
   * 应用推导出的动作。
   * @param force true 表示同一动作也要从头重播（手动重复点击同一按钮）
   */
  private applyState(force = false): void {
    const next = this.resolveState();
    if (!force && next === this._shown) return;

    const action = this.actions[next];
    if (!action) return;

    this._shown = next;

    const suspended = this._suspended;
    if (!force && suspended && suspended.frame.state === next) {
      // 恢复被移动打断的手动动作：帧号与暂停状态原样还原
      this.player.restore(suspended.frame, action);
      this._paused = suspended.paused;
      this._suspended = null;
      this.view.showFrame(action, this.player.frame);
      return;
    }

    this.player.play(next, action);
    this.view.showFrame(action, 0);
    if (force) this._paused = false;
  }

  /** 短暂动作播完：正常模式回到之前的姿态，测试模式的手动动作停在最后一帧 */
  private onTransientFinished(): void {
    const finished = this._shown;
    if (CAT_STATE_CONFIG[finished].kind !== 'transient') return;

    if (this._mode === 'test' && this._manual === finished) {
      this._paused = true;
      return;
    }

    if (this._transient === finished) {
      this._transient = null;
      this._pose = this._transientReturn;
    }
    this.events.onTransientComplete?.(finished);
    this.applyState();
  }

  /** 起身动画：素材缺失时返回 false，调用方直接切 walk（过渡策略） */
  private startGetUp(): boolean {
    const action = this.actions.get_up;
    if (!action) return false;

    this._transient = 'get_up';
    this._transientReturn = 'stand';
    this._shown = 'get_up';
    this.player.play('get_up', action);
    this.view.showFrame(action, 0);
    return true;
  }

  /** 素材缺失时的兜底：优先 idle，其次任意有素材的动作 */
  private fallbackState(): CatState {
    if (this.actions.idle) return 'idle';
    for (const state of CAT_STATES) {
      if (this.actions[state]) return state;
    }
    return 'idle';
  }
}
