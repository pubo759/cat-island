/**
 * 平台适配接口。
 *
 * 设计目的：把"平台能力"与"游戏逻辑"隔开。游戏代码只依赖这个接口，
 * 不直接碰 window / localStorage / wx 等平台对象，后续接微信小游戏时
 * 只需要新增一个实现，不用改动玩法代码。
 */

export type PlatformType = 'web' | 'wechat' | 'unknown';

export interface ScreenInfo {
  /** 逻辑像素宽 */
  width: number;
  /** 逻辑像素高 */
  height: number;
  /** 设备像素比 */
  pixelRatio: number;
}

export interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
}

export interface PlatformAdapter {
  /** 当前平台类型 */
  readonly type: PlatformType;

  /** 屏幕尺寸（逻辑像素） */
  getScreenInfo(): ScreenInfo;

  /** 安全区域，用于避开刘海与底部横条 */
  getSafeArea(): SafeArea;

  /** 是否有触摸输入：用于决定是否启用虚拟摇杆（桌面端只保留键盘） */
  hasTouchInput(): boolean;

  /** 写入本地数据，返回是否成功 */
  saveData(key: string, value: unknown): boolean;

  /** 读取本地数据，不存在或解析失败返回 null */
  loadData<T>(key: string): T | null;

  /** 删除本地数据 */
  removeData(key: string): boolean;
}
