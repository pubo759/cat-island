/**
 * 角色动作状态定义。
 *
 * 所有动作的唯一来源：状态名、优先级、持续轮数都在这里；
 * 具体帧由 manifest 按同名 key 提供，因此新增一个动作只需要补数据。
 */
export const CAT_STATES = ['idle', 'walk', 'sit', 'lie', 'groom', 'stretch', 'sleep'] as const;

export type CatState = (typeof CAT_STATES)[number];

/** 四方向。顺序必须与 manifest.directions 一致，行号即索引。 */
export const CAT_DIRECTIONS = ['down', 'up', 'left', 'right'] as const;

export type CatDirection = (typeof CAT_DIRECTIONS)[number];

export interface CatStateConfig {
  /** 数字越大越优先。walk 由玩家输入驱动，永远最高 */
  priority: number;
  /** 播放多少轮后自动回到 idle；0 表示一直保持，直到被其他状态打断 */
  loops: number;
}

export const CAT_STATE_CONFIG: Record<CatState, CatStateConfig> = {
  walk: { priority: 100, loops: 0 },
  idle: { priority: 60, loops: 0 },
  groom: { priority: 45, loops: 3 },
  stretch: { priority: 45, loops: 1 },
  sit: { priority: 40, loops: 4 },
  lie: { priority: 40, loops: 5 },
  sleep: { priority: 30, loops: 6 }
};
