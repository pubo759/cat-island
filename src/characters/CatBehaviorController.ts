import type { CatState } from './CatState';

/**
 * 自主行为的目标动作。不含 walk：移动只由玩家输入驱动。
 * 这里只是"可能的目标"，某只猫是否真的有素材由可用集合过滤。
 */
export const AUTONOMOUS_BEHAVIOR: readonly CatState[] = ['idle', 'sit', 'lie', 'sleep', 'groom', 'stretch'];

/** 调度时作为"当前正在做什么"的输入，与 CatPose 一一对应 */
export type BehaviorBase = 'idle' | 'sit' | 'lie' | 'sleep';

/** 调度可以产出的目标 */
export type BehaviorTarget = 'idle' | 'sit' | 'lie' | 'sleep' | 'groom' | 'stretch';

interface WeightedOption {
  /** null 表示"什么都不做，继续保持当前姿态" */
  readonly state: BehaviorTarget | null;
  readonly weight: number;
}

/**
 * 行为权重：按当前姿态给出"接下来可能做什么"。
 * 权重只影响概率，不构成固定顺序——同一只猫同样的场景也会走出不同序列。
 *
 * 关键取舍：
 * - 各姿态下"保持现状"的权重都远大于任何单一动作，所以不会频繁切换；
 * - 从 sit / lie 站起来的权重都很低（8~10），不会"几秒就强制站起来"；
 * - 洗脸只从站立或坐姿触发，趴着时不会突然洗脸。
 */
const WEIGHTS: Record<BehaviorBase, readonly WeightedOption[]> = {
  idle: [
    { state: null, weight: 34 },
    { state: 'sit', weight: 26 },
    { state: 'lie', weight: 14 },
    { state: 'groom', weight: 12 },
    { state: 'stretch', weight: 10 },
    { state: 'sleep', weight: 4 }
  ],
  sit: [
    { state: null, weight: 46 },
    { state: 'groom', weight: 20 },
    { state: 'lie', weight: 18 },
    { state: 'sleep', weight: 8 },
    { state: 'idle', weight: 8 }
  ],
  lie: [
    { state: null, weight: 56 },
    { state: 'sleep', weight: 24 },
    { state: 'sit', weight: 10 },
    { state: 'idle', weight: 10 }
  ],
  sleep: [
    { state: null, weight: 82 },
    { state: 'lie', weight: 8 },
    { state: 'idle', weight: 10 }
  ]
};

/**
 * 每个目标动作至少保持多久才重新评估（毫秒，区间内随机）。
 * 坐下 / 趴下 / 睡觉的区间刻意很长——它们是可持续的状态，不是几秒的动画。
 */
const HOLD_MS: Record<BehaviorTarget, readonly [number, number]> = {
  idle: [8000, 18000],
  sit: [30000, 75000],
  lie: [40000, 100000],
  sleep: [70000, 170000],
  groom: [14000, 26000],
  stretch: [12000, 22000]
};

/**
 * 自主行为调度（纯逻辑，不引用引擎）。
 *
 * 不用定时器，也不用固定循环：每帧只累加时间，超过本次随机等待才做一次加权决策。
 * 决策产出的动作会按"目标动作自身的保持区间"重新计时，因此：
 * - 坐下后至少几十秒才可能换动作；
 * - 洗脸这种短暂动作做完后，会隔一段时间才考虑下一件事；
 * - 不会出现 idle → lie → 等几秒 → 强制站起的机械循环。
 */
export class CatBehaviorController {
  private waitMs: number;
  private readonly available: ReadonlySet<CatState>;
  private readonly random: () => number;

  constructor(available: readonly CatState[], random: () => number = Math.random) {
    this.available = new Set(available);
    this.random = random;
    this.waitMs = this.roll('idle');
  }

  /**
   * 玩家开始操作：调度立即让位，并重新计时。
   * 这样松手后不会立刻被要求坐下/趴下。
   */
  notifyInput(): void {
    this.waitMs = this.roll('idle');
  }

  /**
   * 推进调度。只应在"正常模式 + 没有移动 + 没有短暂动作在播"时调用。
   * @param base 当前姿态
   * @returns 需要执行的目标动作；null 表示继续保持现状
   */
  update(dtSeconds: number, base: BehaviorBase): BehaviorTarget | null {
    this.waitMs -= dtSeconds * 1000;
    if (this.waitMs > 0) return null;
    return this.decide(base);
  }

  /** 跳过等待立刻决策一次（调试面板 / 自动化验证行为链时使用） */
  forceDecision(base: BehaviorBase): BehaviorTarget | null {
    return this.decide(base);
  }

  private decide(base: BehaviorBase): BehaviorTarget | null {
    const target = this.pick(base);
    this.waitMs = this.roll(target ?? base);
    return target;
  }

  /** 按权重抽一个目标；不可用（素材缺失）或等于当前姿态的选项会被排除 */
  private pick(base: BehaviorBase): BehaviorTarget | null {
    const options = WEIGHTS[base].filter((option) => {
      if (option.state === null) return true;
      if (option.state === base) return false;
      return this.available.has(option.state);
    });

    const total = options.reduce((sum, option) => sum + option.weight, 0);
    if (total <= 0) return null;

    let roll = this.random() * total;
    for (const option of options) {
      roll -= option.weight;
      if (roll <= 0) return option.state;
    }
    return options[options.length - 1].state;
  }

  private roll(target: BehaviorTarget): number {
    const [min, max] = HOLD_MS[target];
    return min + this.random() * (max - min);
  }
}
