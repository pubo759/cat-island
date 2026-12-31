/**
 * 角色动作状态定义。
 *
 * 所有动作的唯一来源：动作名、动作类型、播放轮数、显示名都在这里；
 * 具体帧由 manifest 按同名 key 提供，因此新增一个动作只需要补数据。
 */

export const CAT_STATES = ['idle', 'walk', 'sit', 'lie', 'groom', 'stretch', 'sleep', 'wash', 'get_up'] as const;

export type CatState = (typeof CAT_STATES)[number];

/** 四方向。顺序必须与 manifest.directions 一致，行号即索引。 */
export const CAT_DIRECTIONS = ['down', 'up', 'left', 'right'] as const;

export type CatDirection = (typeof CAT_DIRECTIONS)[number];

/**
 * 动作类型：决定"怎么播"，不决定"什么时候播"。
 * - loop：循环播放，可无限持续（idle / walk / sleep）
 * - pose：单次播到最后一帧后保持该姿态，不自动返回（sit / lie）
 * - transient：短暂动作，按配置轮数播完后交还给上层（groom / stretch / get_up）
 */
export type CatAnimKind = 'loop' | 'pose' | 'transient';

export interface CatStateConfig {
  readonly kind: CatAnimKind;
  /** 调试面板与日志用的中文名 */
  readonly label: string;
  /** 仅 transient 使用：需要连续播放的轮数；loop / pose 忽略 */
  readonly cycles: number;
}

export const CAT_STATE_CONFIG: Record<CatState, CatStateConfig> = {
  idle: { kind: 'loop', label: '待机', cycles: 0 },
  walk: { kind: 'loop', label: '行走', cycles: 0 },
  /** 坐下：播到最后一帧就是坐姿，之后一直保持 */
  sit: { kind: 'pose', label: '坐下', cycles: 0 },
  /** 趴下：同上 */
  lie: { kind: 'pose', label: '趴下', cycles: 0 },
  /** 睡觉：轻微呼吸循环，可以一直睡 */
  sleep: { kind: 'loop', label: '睡觉', cycles: 0 },
  groom: { kind: 'transient', label: '洗脸', cycles: 2 },
  /** 舔毛：低头舔舐身体。与 groom（抬爪擦脸）区分，作为独立动作 */
  wash: { kind: 'transient', label: '舔毛', cycles: 2 },
  stretch: { kind: 'transient', label: '伸懒腰', cycles: 1 },
  /**
   * 起身：接口预留。素材未提供时不会被播放，
   * 离开 sit / lie 只能直接切到 walk（明确的过渡策略，不做假拉伸）。
   */
  get_up: { kind: 'transient', label: '起身', cycles: 1 }
};

/**
 * 身体姿态：与"正在播哪个动作"分开。
 * 坐下 / 趴下 / 睡觉是可长期保持的姿态，站着则是默认姿态。
 */
export type CatPose = 'stand' | 'sit' | 'lie' | 'sleep';

/** 姿态对应的基础动作（也是自主行为调度的输入） */
export const POSE_TO_STATE: Record<CatPose, CatState> = {
  stand: 'idle',
  sit: 'sit',
  lie: 'lie',
  sleep: 'sleep'
};

/** 动作 -> 姿态；短暂动作不对应任何姿态，返回 null */
export function stateToPose(state: CatState): CatPose | null {
  switch (state) {
    case 'idle':
    case 'walk':
      return 'stand';
    case 'sit':
      return 'sit';
    case 'lie':
      return 'lie';
    case 'sleep':
      return 'sleep';
    default:
      return null;
  }
}
