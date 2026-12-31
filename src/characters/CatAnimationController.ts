import { catAnimKey } from './CatAnimations';
import { CAT_STATE_CONFIG, type CatDirection, type CatState } from './CatState';
import type { CatManifest } from './CatManifest';
import type { CatView } from './CatView';

/** 状态请求来源：玩家输入 / 自主行为。两者准入规则不同。 */
export type CatStateSource = 'input' | 'behavior';

/**
 * 动作状态机，也是唯一的动画播放入口。
 *
 * 准入规则（用规则取代多个布尔量互相打架）：
 * - walk：玩家操作，任何状态都能立刻被它打断
 * - idle：只有从 walk 松手时进入
 * - 自主动作（sit/lie/groom/stretch/sleep）：只在 idle 期间由行为系统触发
 *
 * 由这三条可推出：任意时刻有且只有一个状态在驱动身体，
 * 自主动作之间不会互相抢占，玩家的移动输入永远能立即接管。
 */
export class CatAnimationController {
  private _state: CatState = 'idle';
  private _direction: CatDirection;
  private elapsedMs = 0;
  private durationMs = Number.POSITIVE_INFINITY;

  constructor(
    private readonly view: CatView,
    private readonly manifest: CatManifest | null,
    direction: CatDirection
  ) {
    this._direction = direction;
    this.play();
  }

  get state(): CatState {
    return this._state;
  }

  get direction(): CatDirection {
    return this._direction;
  }

  /**
   * 申请进入某个状态。
   * @returns 是否真的发生了切换（供调用方决定是否重置计时等）
   */
  request(next: CatState, source: CatStateSource): boolean {
    if (!this.canEnter(next, source)) return false;
    this.enter(next);
    return true;
  }

  /** 朝向变化：用新方向重播当前状态，位置不受影响 */
  setDirection(direction: CatDirection): void {
    if (this._direction === direction) return;
    this._direction = direction;
    this.play();
  }

  /** 计时推进；一次性动作播完自动回到待机 */
  update(dtSeconds: number): void {
    if (!Number.isFinite(this.durationMs)) return;
    this.elapsedMs += dtSeconds * 1000;
    if (this.elapsedMs < this.durationMs) return;
    this.enter('idle');
  }

  private canEnter(next: CatState, source: CatStateSource): boolean {
    if (next === this._state) return false;
    // 玩家移动优先级最高：任何状态都能被 walk 打断
    if (next === 'walk') return true;
    // 松手回待机：只允许从 walk 回来
    if (next === 'idle') return this._state === 'walk';
    // 自主动作只在待机时进入，且必须由行为系统发起
    return source === 'behavior' && this._state === 'idle';
  }

  private enter(state: CatState): void {
    this._state = state;
    this.elapsedMs = 0;
    this.durationMs = this.durationOf(state);
    this.play();
  }

  /** 一次性动作的时长 = 单轮动画时长 × 轮数；0 轮表示一直保持 */
  private durationOf(state: CatState): number {
    const loops = CAT_STATE_CONFIG[state].loops;
    if (loops <= 0) return Number.POSITIVE_INFINITY;

    const spec = this.manifest?.animations[state];
    if (!spec || spec.frameRate <= 0) return Number.POSITIVE_INFINITY;

    return (spec.count / spec.frameRate) * 1000 * loops;
  }

  private play(): void {
    this.view.play(catAnimKey(this._state, this._direction));
  }
}
