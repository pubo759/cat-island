import Phaser from 'phaser';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import type { MoveVector } from '../input/InputManager';
import { DESIGN_HEIGHT, DESIGN_WIDTH, Palette } from '../config/GameConfig';

/** 底盘半径（设计像素） */
const BASE_RADIUS = 96;
/** 圆帽半径 */
const KNOB_RADIUS = 40;
/** 圆帽中心可移动的最大距离，保证圆帽不越出底盘 */
const MAX_TRAVEL = BASE_RADIUS - KNOB_RADIUS;
/** 死区：归一化位移小于该值视为未推动，避免手指抖动导致角色乱走 */
const DEAD_ZONE = 0.2;
/** 与屏幕边缘（安全区）之间的距离 */
const EDGE_PADDING = 20;
/** 安全区换算后允许的上限，防止极端 inset 把摇杆挤到屏幕中间 */
const MAX_LEFT_INSET = DESIGN_WIDTH * 0.15;
const MAX_BOTTOM_INSET = DESIGN_HEIGHT * 0.2;

/**
 * 屏幕左下角的虚拟摇杆。
 *
 * 所有元素都挂在 scrollFactor = 0 的容器里，因此固定在屏幕坐标，
 * 不随相机滚动；判定也用 pointer.x / pointer.y（画布坐标），
 * 与相机位置无关。
 *
 * 多点触控：只有第一根按在底盘上的手指被"占用"，后续手指不影响摇杆；
 * 摇杆也不会影响其它触点（本作已取消点击地图移动）。
 */
export class VirtualJoystick {
  private readonly scene: Phaser.Scene;
  private readonly platform: PlatformAdapter;
  private readonly layer: Phaser.GameObjects.Container;
  private readonly knob: Phaser.GameObjects.Arc;
  private readonly hitArea: Phaser.GameObjects.Zone;

  /** 对外输出的单位向量，复用一个对象，避免每帧产生垃圾 */
  private readonly output: MoveVector = { x: 0, y: 0 };

  private activePointerId: number | null = null;
  private centerX = 0;
  private centerY = 0;

  constructor(scene: Phaser.Scene, platform: PlatformAdapter) {
    this.scene = scene;
    this.platform = platform;

    const base = scene.add
      .circle(0, 0, BASE_RADIUS, Palette.cream, 0.14)
      .setStrokeStyle(2, Palette.cream, 0.34);
    this.knob = scene.add
      .circle(0, 0, KNOB_RADIUS, Palette.cream, 0.5)
      .setStrokeStyle(2, Palette.cream, 0.7);

    this.layer = scene.add.container(0, 0, [base, this.knob]);
    this.layer.setScrollFactor(0);
    this.layer.setDepth(9000);

    // 命中区单独用 Zone：默认触摸指针只有 1 个，这里补到 3 个，
    // 保证摇杆不会和其它手指互相抢占（场景重启时不再重复追加）
    const missingPointers = 3 - scene.input.manager.pointers.length;
    if (missingPointers > 0) scene.input.addPointer(missingPointers);
    this.hitArea = scene.add.zone(0, 0, BASE_RADIUS * 2, BASE_RADIUS * 2);
    this.hitArea.setScrollFactor(0);
    this.hitArea.setInteractive(
      new Phaser.Geom.Circle(BASE_RADIUS, BASE_RADIUS, BASE_RADIUS),
      Phaser.Geom.Circle.Contains
    );

    this.hitArea.on('pointerdown', this.onPress, this);
    scene.input.on('pointermove', this.onDrag, this);
    scene.input.on('pointerup', this.onRelease, this);
    scene.scale.on('resize', this.layout, this);

    this.layout();
  }

  /**
   * 读取当前推动方向（单位向量）。为零向量表示回到中心。
   * 用指针实时状态兜底：手指在画布外抬起时可能收不到 pointerup，
   * 这里自愈，避免角色一直往前滑。
   */
  getVector(): MoveVector {
    if (this.activePointerId !== null && !this.isPointerDown(this.activePointerId)) {
      this.reset();
    }
    return this.output;
  }

  private onPress(pointer: Phaser.Input.Pointer): void {
    // 已被其它手指占用时不响应，避免两根手指争夺摇杆
    if (this.activePointerId !== null) return;
    this.activePointerId = pointer.id;
    this.updateFromPointer(pointer);
  }

  private onDrag(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) return;
    this.updateFromPointer(pointer);
  }

  private onRelease(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.activePointerId) return;
    this.reset();
  }

  /** 手指位置 -> 圆帽位置 + 归一化方向 */
  private updateFromPointer(pointer: Phaser.Input.Pointer): void {
    const dx = pointer.x - this.centerX;
    const dy = pointer.y - this.centerY;
    const distance = Math.hypot(dx, dy);

    if (distance < 0.0001) {
      this.reset();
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

  private reset(): void {
    this.activePointerId = null;
    this.knob.setPosition(0, 0);
    this.output.x = 0;
    this.output.y = 0;
  }

  private isPointerDown(id: number): boolean {
    const pointers = this.scene.input.manager.pointers;
    for (let i = 0; i < pointers.length; i++) {
      if (pointers[i].id === id) return pointers[i].isDown;
    }
    return false;
  }

  /**
   * 安全区换算：平台给的是 CSS 像素，除以显示缩放才能落到设计分辨率坐标。
   * 旋转屏幕或浏览器工具栏收起时会触发 resize，需要重新摆位。
   */
  private layout(): void {
    const displayScaleX = this.scene.scale.displayScale.x;
    const scaleToDesign = displayScaleX > 0 ? 1 / displayScaleX : 1;
    const safe = this.platform.getSafeArea();

    const leftInset = Math.min(Math.max(safe.left * scaleToDesign, 0), MAX_LEFT_INSET);
    const bottomInset = Math.min(Math.max(safe.bottom * scaleToDesign, 0), MAX_BOTTOM_INSET);

    this.centerX = leftInset + EDGE_PADDING + BASE_RADIUS;
    this.centerY = DESIGN_HEIGHT - bottomInset - EDGE_PADDING - BASE_RADIUS;

    this.layer.setPosition(this.centerX, this.centerY);
    this.hitArea.setPosition(this.centerX, this.centerY);

    // 拖动中改变布局（旋转）会让手指与圆帽错位，直接归零更安全
    if (this.activePointerId !== null) this.reset();
  }

  destroy(): void {
    this.scene.scale.off('resize', this.layout, this);
    this.scene.input.off('pointermove', this.onDrag, this);
    this.scene.input.off('pointerup', this.onRelease, this);
    this.hitArea.off('pointerdown', this.onPress, this);
    this.hitArea.destroy();
    this.layer.destroy(true);
  }
}
