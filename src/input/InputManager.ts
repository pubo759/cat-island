import Phaser from 'phaser';

export interface MoveVector {
  x: number;
  y: number;
}

const ZERO: MoveVector = { x: 0, y: 0 };

/**
 * 输入管理：把键盘与指针两种输入统一成"移动方向"。
 *
 * 游戏逻辑只拿到一个归一化向量，不关心输入来自键盘还是触摸，
 * 后续接虚拟摇杆时只需在这里扩展，场景代码不用改。
 */
export class InputManager {
  private readonly scene: Phaser.Scene;
  private readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys | null;
  private readonly keys: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  } | null;

  private pointerActive = false;
  private readonly pointerWorld = new Phaser.Math.Vector2();

  /** 指针距角色小于该值时不移动，避免原地抖动 */
  private static readonly DEAD_ZONE = 24;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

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
      // 移动端没有键盘插件，退化为纯指针操作
      this.cursors = null;
      this.keys = null;
    }

    scene.input.on('pointerdown', this.onPointerDown, this);
    scene.input.on('pointermove', this.onPointerMove, this);
    scene.input.on('pointerup', this.onPointerUp, this);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    this.pointerActive = true;
    this.syncPointerWorld(pointer);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.pointerActive) return;
    this.syncPointerWorld(pointer);
  }

  private onPointerUp(): void {
    this.pointerActive = false;
  }

  private syncPointerWorld(pointer: Phaser.Input.Pointer): void {
    const wp = pointer.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2;
    this.pointerWorld.set(wp.x, wp.y);
  }

  /**
   * 计算当前移动方向（单位向量）。
   * @param currentX 角色当前世界坐标 X
   * @param currentY 角色当前世界坐标 Y
   */
  getMoveVector(currentX: number, currentY: number): MoveVector {
    let dx = 0;
    let dy = 0;

    if (this.keys) {
      if (this.keys.left.isDown || (this.cursors && this.cursors.left.isDown)) dx -= 1;
      if (this.keys.right.isDown || (this.cursors && this.cursors.right.isDown)) dx += 1;
      if (this.keys.up.isDown || (this.cursors && this.cursors.up.isDown)) dy -= 1;
      if (this.keys.down.isDown || (this.cursors && this.cursors.down.isDown)) dy += 1;
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      return { x: dx / len, y: dy / len };
    }

    if (this.pointerActive) {
      const tx = this.pointerWorld.x - currentX;
      const ty = this.pointerWorld.y - currentY;
      const len = Math.hypot(tx, ty);
      if (len > InputManager.DEAD_ZONE) {
        return { x: tx / len, y: ty / len };
      }
    }

    return ZERO;
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onPointerDown, this);
    this.scene.input.off('pointermove', this.onPointerMove, this);
    this.scene.input.off('pointerup', this.onPointerUp, this);
  }
}
