import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { createPlatform } from '../platform/PlatformFactory';
import { StorageKeys } from '../config/Assets';
import type { PlayerSave } from './types';

/**
 * 全局管理器：持有平台适配器，统一处理存档读写。
 *
 * 单例是合理的：一个页面只应有一个平台适配器和一份游戏状态。
 * 场景通过 GameManager.instance 访问，不各自 new，避免多份状态不一致。
 */
export class GameManager {
  private static _instance: GameManager | null = null;

  readonly platform: PlatformAdapter;

  private constructor(platform: PlatformAdapter) {
    this.platform = platform;
  }

  static get instance(): GameManager {
    if (!GameManager._instance) {
      GameManager._instance = new GameManager(createPlatform());
    }
    return GameManager._instance;
  }

  /**
   * 读取玩家存档。
   * 返回 null 表示没有存档或存档损坏，调用方应使用默认初始状态。
   */
  loadPlayer(): PlayerSave | null {
    const data = this.platform.loadData<PlayerSave>(StorageKeys.PLAYER);
    if (!data || typeof data !== 'object') return null;
    // 基本字段校验：外部存储属于系统边界，不能假定内容可信
    if (typeof data.x !== 'number' || typeof data.y !== 'number') return null;
    if (data.facing !== 1 && data.facing !== -1) return null;
    return data;
  }

  savePlayer(data: PlayerSave): boolean {
    return this.platform.saveData(StorageKeys.PLAYER, data);
  }
}
