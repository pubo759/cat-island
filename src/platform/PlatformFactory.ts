import type { PlatformAdapter } from './PlatformAdapter';
import { WebAdapter } from './WebAdapter';

/**
 * 根据运行环境创建平台适配器。
 *
 * 微信小游戏适配的扩展点就在这里：检测到 wx 运行时后返回另一个
 * PlatformAdapter 实现即可。本阶段不编写该实现，因为尚无真机验证条件，
 * 提前写出来的微信接口无法保证正确。
 */
export function createPlatform(): PlatformAdapter {
  return new WebAdapter();
}
