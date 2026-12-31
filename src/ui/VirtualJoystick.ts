import Phaser from 'phaser';
import type { MoveVector } from '../input/InputManager';
import { Palette } from '../config/GameConfig';

/** 底盘半径（设计像素） */
const BASE_RADIUS = 96;
/** 圆帽半径 */
const KNOB_RADIUS = 40;
/** 圆帽中心可移动的最大距离，保证圆帽不越出底盘 */
const MAX_TRAVEL = BASE_RADIUS - KNOB_RADIUS;
/** 死区：归一化位移小于该值视为未推动，避免手指抖动导致角色乱走 */
const DEAD_ZONE = 0.2;

/**
 * 悬浮虚拟摇杆（仅触摸设备启用）。
 *
 * 平时完全隐藏；手指按下时，摇杆立刻出现在按下的位置，
 * 拖动方向即移动方向，松手后立即归零并隐藏。
 *
 * 所有元素都挂在 scrollFactor = 0 的容器里，固定在屏幕坐标，不随相机滚动；
 * 判定用 pointer.x / pointer.y（画布坐标），与相机位置无关。
 *
 * 多点触控：只有第一根手指被"占用"，后续手指不会抢走摇杆。
 */
export class VirtualJoystick {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Container;
  private readonly knob: Phaser.GameObjects.Arc;

  /** 对外输出的单位向量，复用一个对象，避免每帧产生垃圾 */
  private readonly output: MoveVector = { x: 0, y: 0 };

  private activePointerId: number | null = null;
  private centerX = 0;
  private centerY = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    const base = scene.add
      .circle(0, 0, BASE_RADIUS, Palette.cream, 0.16)
      .setStrokeStyle(2, Palette.cream, 0.34);
    this.knob = scene.add
      .circle(0, 0, KNOB_RADIUS, Palette.cream, 0.5)
      .setStrokeStyle(2, Palette.cream, 0.7);

    this.layer = scene.add.container(0, 0, [base, this.knob]);
    this.layer.setScrollFactor(0);
    this.layer.setDepth(9000);
    // 默认隐藏，等手指按下才出现
    this.layer.setVisible(false);

    // 默认触摸指针只有 1 个，这里补到 3 个，保证摇杆不会和其它手指互相抢占
    const missingPointers = 3 - scene.input.manager.pointers.length;
    if (missingPointers > 0) scene.input.addPointer(missingPointers);

    scene.input.on('pointerdown', this.onPress, this);
    scene.input.on('pointermove', this.onDrag, this);
    scene.input.on('pointerup', this.onRelease, this);
  }

  /**
   * 读取当前推动方向（单位向量）。为零向量表示回到中心。
   * 用指针实时状态兜底：手指在画布外抬起时可能收不到 pointerup，
   * 这里自愈，避免角色一直往前滑。
   */
  getVector(): MoveVector {
    if (this.activePointerId !== null && !this.isPointerDown(this.activePointerId)) {
      this.release();
    }
    return this.output;
  }

  /** 按下：摇杆出现在手指位置，圆帽先回中心 */
  private onPress(pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]): void {
    // 已被其它手指占用时不响应
    if (this.activePointerId !== null) return;
    // 手指落在 UI（调试面板等可交互元素）上：不生成摇杆，避免点按钮时角色乱走
    if (currentlyOver.length > 0) return;

    this.activePointerId = pointer.id;
    this.centerX = pointer.x;
    this.centerY = pointer.y;
    this.knob.setPosition(0, 0);
    this.output.x = 0;
    this.output.y = 0;
    this.layer.setPosition(this.centerX, this.centerY);
    this.layer.setVisible(true);
  }

  private onDrag(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) return;
    this.updateFromPointer(pointer);
  }

  private onRelease(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) return;
    this.release();
  }

  /** 手指位置 -> 圆帽位置 + 归一化方向 */
  private updateFromPointer(pointer: Phaser.Input.Pointer): void {
    const dx = pointer.x - this.centerX;
    const dy = pointer.y - this.centerY;
    const distance = Math.hypot(dx, dy);

    if (distance < 0.0001) {
      this.knob.setPosition(0, 0);
      this.output.x = 0;
      this.output.y = 0;
      return;
    }

    const nx = dx / distance;
    const ny = dy / distance;
    const travel = Math.min(distance, MAX_TRAVEL);

    // 圆帽严格限制在底盘内
    this.knob.setPosition(nx * travel, ny * travel);

    if (travel / MAX_TRAVEL < DEAD_ZONE) {
      this.output.x = 0;
      this.output.y = 0;
      return;
    }

    this.output.x = nx;
    this.output.y = ny;
  }

  /** 松手：方向归零并隐藏，猫咪当帧停止 */
  private release(): void {
    this.activePointerId = null;
    this.knob.setPosition(0, 0);
    this.output.x = 0;
    this.output.y = 0;
    this.layer.setVisible(false);
  }

  private isPointerDown(id: number): boolean {
    const pointers = this.scene.input.manager.pointers;
    for (let i = 0; i < pointers.length; i++) {
      if (pointers[i].id === id) return pointers[i].isDown;
    }
    return false;
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onPress, this);
    this.scene.input.off('pointermove', this.onDrag, this);
    this.scene.input.off('pointerup', this.onRelease, this);
    this.layer.destroy(true);
  }
}
