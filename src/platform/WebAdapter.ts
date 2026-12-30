import type { PlatformAdapter, PlatformType, SafeArea, ScreenInfo } from './PlatformAdapter';

/**
 * Web 平台实现。
 *
 * 只负责浏览器相关能力：尺寸、安全区、localStorage。
 * 游戏逻辑不应直接调用这里以外的浏览器 API。
 */
export class WebAdapter implements PlatformAdapter {
  readonly type: PlatformType = 'web';

  getScreenInfo(): ScreenInfo {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      pixelRatio: window.devicePixelRatio || 1
    };
  }

  /**
   * 通过一个临时探测元素读取 CSS env(safe-area-inset-*)。
   * 浏览器不支持 env() 时计算结果为 0，等价于无安全区，不会出错。
   */
  getSafeArea(): SafeArea {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding-top:env(safe-area-inset-top);' +
      'padding-right:env(safe-area-inset-right);' +
      'padding-bottom:env(safe-area-inset-bottom);' +
      'padding-left:env(safe-area-inset-left);';
    document.body.appendChild(probe);

    const style = window.getComputedStyle(probe);
    const top = parseFloat(style.paddingTop) || 0;
    const right = parseFloat(style.paddingRight) || 0;
    const bottom = parseFloat(style.paddingBottom) || 0;
    const left = parseFloat(style.paddingLeft) || 0;

    document.body.removeChild(probe);

    const { width, height } = this.getScreenInfo();
    return {
      top,
      right,
      bottom,
      left,
      width: Math.max(0, width - left - right),
      height: Math.max(0, height - top - bottom)
    };
  }

  /**
   * 是否有触摸输入。
   * 桌面浏览器（无触摸屏）返回 false，游戏因此不创建虚拟摇杆，只保留键盘。
   * 调试用：URL 带 ?joystick=1 可强制启用，方便在桌面上用鼠标验证摇杆。
   */
  hasTouchInput(): boolean {
    if (new URLSearchParams(window.location.search).has('joystick')) return true;
    return navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  }

  saveData(key: string, value: unknown): boolean {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      // 隐私模式或配额用尽时会抛异常，此处降级为"保存失败"而不是让游戏崩溃
      return false;
    }
  }

  loadData<T>(key: string): T | null {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  removeData(key: string): boolean {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
}
