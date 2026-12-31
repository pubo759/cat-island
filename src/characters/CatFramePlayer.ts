import { CAT_STATE_CONFIG, type CatState } from './CatState';
import type { CatActionVisual } from './pack/CatPackLoader';

/**
 * 播放器的可保存状态。
 * 手动指定动作被玩家移动临时打断时，用它在松手后原样恢复（含暂停状态与帧号）。
 */
export interface CatFrameSnapshot {
  readonly state: CatState;
  readonly frame: number;
  readonly elapsedMs: number;
  readonly step: number;
  readonly done: boolean;
}

/**
 * 帧驱动（纯逻辑，不认识 Phaser 对象）。
 *
 * 刻意不用 Phaser 的 AnimationState：暂停检查、逐帧前进/后退、变速都需要精确控制
 * "当前第几帧"，自己按时间累加给出帧号既可控又不依赖引擎内部状态。
 *
 * 三种动作类型在这里的差异：
 * - loop：帧号循环，永不结束
 * - pose：推进到最后一帧后标记 done 并停住，即"保持姿态"
 * - transient：按配置轮数播完后标记 done，并向上层报告一次"播完了"
 */
export class CatFramePlayer {
  private _state: CatState = 'idle';
  private action: CatActionVisual | null = null;
  private _frame = 0;
  private elapsedMs = 0;
  /** 已推进的帧步数，用于计算 transient 的总轮数 */
  private _step = 0;
  private _done = false;

  get state(): CatState {
    return this._state;
  }

  get frame(): number {
    return this._frame;
  }

  get totalFrames(): number {
    return this.action?.frames ?? 0;
  }

  /** 该动作已经停止推进（姿态保持在最后一帧，或短暂动作播完） */
  get finished(): boolean {
    return this._done;
  }

  get actionVisual(): CatActionVisual | null {
    return this.action;
  }

  /** 从第一帧开始播放 */
  play(state: CatState, action: CatActionVisual): void {
    this._state = state;
    this.action = action;
    this._frame = 0;
    this._step = 0;
    this.elapsedMs = 0;
    this._done = false;
  }

  /** 恢复到保存过的播放位置 */
  restore(snapshot: CatFrameSnapshot, action: CatActionVisual): void {
    this._state = snapshot.state;
    this.action = action;
    this._frame = Math.min(Math.max(snapshot.frame, 0), Math.max(0, action.frames - 1));
    const cycles = Math.max(1, CAT_STATE_CONFIG[snapshot.state].cycles);
    this._step = Math.min(snapshot.step, action.frames * cycles);
    this.elapsedMs = snapshot.elapsedMs;
    this._done = snapshot.done;
  }

  snapshot(): CatFrameSnapshot {
    return {
      state: this._state,
      frame: this._frame,
      elapsedMs: this.elapsedMs,
      step: this._step,
      done: this._done
    };
  }

  /**
   * 按时间推进。
   * @param dtSeconds 帧间隔（秒）
   * @param speed 播放速度倍率（0.5 / 1 / 2 ……）
   * @returns 本次调用是否刚好播完（只有 transient 会返回 true，且只返回一次）
   */
  advance(dtSeconds: number, speed: number): boolean {
    const action = this.action;
    if (!action || this._done || action.frames <= 0) return false;

    this.elapsedMs += dtSeconds * 1000 * speed;
    const frameMs = 1000 / Math.max(1, action.frameRate);
    let justFinished = false;
    // 一帧时间可能跨过多帧（低帧率素材 + 卡顿），循环推进到当前时间点
    while (!this._done && this.elapsedMs >= frameMs) {
      this.elapsedMs -= frameMs;
      if (this.advanceFrame(action)) justFinished = true;
    }
    return justFinished;
  }

  /**
   * 手动逐帧：+1 下一帧 / -1 上一帧。到头回绕，方便把所有帧都翻一遍。
   * 调用方负责先暂停。
   */
  step(delta: number): void {
    const action = this.action;
    if (!action || action.frames <= 0) return;
    this._frame = (this._frame + delta + action.frames) % action.frames;
    this._step = this._frame;
    this.elapsedMs = 0;
    this._done = false;
  }

  /** 推进一帧；返回是否在本次推进中播完 */
  private advanceFrame(action: CatActionVisual): boolean {
    const config = CAT_STATE_CONFIG[this._state];

    if (config.kind === 'loop') {
      this._frame = (this._frame + 1) % action.frames;
      return false;
    }

    if (config.kind === 'pose') {
      // 到达最后一帧即目标姿态，停住不再推进
      if (this._frame < action.frames - 1) this._frame += 1;
      if (this._frame >= action.frames - 1) this._done = true;
      return false;
    }

    const cycles = Math.max(1, config.cycles);
    const lastStep = action.frames * cycles - 1;
    this._step += 1;
    this._frame = this._step % action.frames;
    if (this._step >= lastStep) {
      this._done = true;
      return true;
    }
    return false;
  }
}
