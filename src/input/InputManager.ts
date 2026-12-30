import Phaser from 'phaser';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { VirtualJoystick } from '../ui/VirtualJoystick';

export interface MoveVector {
  x: number;
  y: number;
}

/**
 * 输入管理：把键盘与虚拟摇杆统一成"移动方向"。
 *
 * 游戏逻辑只拿到一个归一化向量，不关心输入来自键盘还是触摸。
 * 触摸设备（手机）用悬浮摇杆：手指按下屏幕的位置即摇杆位置；
 * 桌面端不创建摇杆，只保留 WASD / 方向键。
 */
export class InputManager {
  private readonly joystick: VirtualJoystick | null;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys | null;
  private readonly keys: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  } | null;

  /** 每帧复用同一个向量对象，避免频繁分配 */
  private readonly moveVector: MoveVector = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, platform: PlatformAdapter) {
    // 桌面浏览器没有触摸输入，不创建摇杆，避免挡住画面
    this.joystick = platform.hasTouchInput() ? new VirtualJoystick(scene) : null;

    const keyboard = scene.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.keys = {
        up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D)
      };
    } else {
      // 移动端没有键盘插件，纯摇杆操作
      this.cursors = null;
      this.keys = null;
    }
  }

  /**
   * 计算当前移动方向（单位向量）。
   * 键盘优先，没有按键时读取摇杆；零向量表示静止。
   */
  getMoveVector(): MoveVector {
    const out = this.moveVector;
    out.x = 0;
    out.y = 0;

    const cursors = this.cursors;
    const keys = this.keys;
    if (keys && cursors) {
      if (keys.left.isDown || cursors.left.isDown) out.x -= 1;
      if (keys.right.isDown || cursors.right.isDown) out.x += 1;
      if (keys.up.isDown || cursors.up.isDown) out.y -= 1;
      if (keys.down.isDown || cursors.down.isDown) out.y += 1;
    }

    if (out.x !== 0 || out.y !== 0) {
      // 归一化：斜向移动不会比直线更快
      const len = Math.hypot(out.x, out.y);
      out.x /= len;
      out.y /= len;
      return out;
    }

    const joystick = this.joystick;
    if (joystick) {
      const stick = joystick.getVector();
      out.x = stick.x;
      out.y = stick.y;
    }
    return out;
  }

  destroy(): void {
    this.joystick?.destroy();
  }
}
