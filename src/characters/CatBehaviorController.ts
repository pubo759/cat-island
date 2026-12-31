import type { CatState } from './CatState';

/** 自主行为候选。sleep 暂不自动触发，保留为由外部直接调用的动作。 */
const BEHAVIOR_POOL: readonly CatState[] = ['sit', 'groom', 'stretch', 'lie'];

/** 连续待机多久之后才允许触发（毫秒，区间内随机） */
const IDLE_MIN_MS = 4000;
const IDLE_MAX_MS = 8000;

/** 两次自主动作之间的最短间隔（毫秒），避免"每隔几秒做一个" */
const COOLDOWN_MS = 12000;

/**
 * 自主行为调度。
 *
 * 不使用定时器：每帧累加时间，越过阈值才做一次判定，
 * 既不产生大量 Timer 对象，也不会因为重复 enter 帧而连续触发。
 *
 * 只有状态真的是 idle 时才累计待机时间，所以玩家一操作、或者动作正在播放，
 * 计时都会清零，不会出现"人还在走路就被要求坐下"的情况。
 */
export class CatBehaviorController {
  private idleMs = 0;
  private cooldownMs = 0;
  private thresholdMs: number;
  private lastAction: CatState | null = null;

  constructor(private readonly random: () => number = Math.random) {
    this.thresholdMs = this.rollThreshold();
  }

  /**
   * 推进计时并给出决策。
   * @returns 需要触发的动作；不需要时返回 null
   */
  update(dtSeconds: number, state: CatState): CatState | null {
    const dtMs = dtSeconds * 1000;

    if (this.cooldownMs > 0) this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);

    if (state !== 'idle') {
      this.idleMs = 0;
      return null;
    }

    this.idleMs += dtMs;
    if (this.cooldownMs > 0) return null;
    if (this.idleMs < this.thresholdMs) return null;

    return this.pick();
  }

  /** 动作真正开始播放后再调用，重置计时与冷却 */
  notifyStarted(state: CatState): void {
    this.lastAction = state;
    this.idleMs = 0;
    this.cooldownMs = COOLDOWN_MS;
    this.thresholdMs = this.rollThreshold();
  }

  /** 从候选里随机挑一个，并排除上一次做过的动作 */
  private pick(): CatState {
    const candidates = BEHAVIOR_POOL.filter((state) => state !== this.lastAction);
    const index = Math.min(candidates.length - 1, Math.floor(this.random() * candidates.length));
    return candidates[index];
  }

  private rollThreshold(): number {
    return IDLE_MIN_MS + this.random() * (IDLE_MAX_MS - IDLE_MIN_MS);
  }
}
