/** 玩家存档结构。字段变更时同步提升 version。 */
export interface PlayerSave {
  version: number;
  /** 世界坐标 */
  x: number;
  y: number;
  /** 朝向：1 朝右，-1 朝左 */
  facing: 1 | -1;
  /** 保存时间戳 */
  savedAt: number;
}

export const SAVE_VERSION = 1;
