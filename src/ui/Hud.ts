import Phaser from 'phaser';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { Palette } from '../config/GameConfig';

const HEX_CREAM = Phaser.Display.Color.IntegerToColor(Palette.cream).rgba;

/**
 * 抬头显示（横屏版式）。
 *
 * 固定在相机上（scrollFactor 0），并根据平台安全区做内缩，
 * 保证刘海屏和底部手势条不会挡住文字；摇杆在左下角，HUD 文字避开该区域。
 */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly platform: PlatformAdapter;
  private readonly container: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly info: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, platform: PlatformAdapter) {
    this.scene = scene;
    this.platform = platform;

    const title = scene.add.text(0, 0, 'Cat Island', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '28px',
      color: HEX_CREAM
    });
    title.setOrigin(0, 0);

    const info = scene.add.text(0, 0, '', {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      color: HEX_CREAM
    });
    info.setAlpha(0.75);

    // 桌面端隐藏摇杆，提示键位；触摸端提示悬浮摇杆的操作方式
    const hintText = platform.hasTouchInput()
      ? '按住屏幕任意位置拖动移动，松开即停'
      : 'WASD / 方向键移动';

    const hint = scene.add.text(0, 0, hintText, {
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '16px',
      color: HEX_CREAM
    });
    hint.setOrigin(0.5, 0.5);
    hint.setAlpha(0.7);

    this.title = title;
    this.info = info;
    this.hint = hint;

    this.container = scene.add.container(0, 0, [title, info, hint]);
    this.container.setScrollFactor(0);
    this.container.setDepth(10000);

    this.layout();
    scene.scale.on('resize', this.layout, this);
  }

  /** 刷新平台信息文字 */
  setInfo(text: string): void {
    this.info.setText(text);
  }

  /**
   * 安全区换算：平台给的是 CSS 像素，需要除以 Phaser 的显示缩放，
   * 才能换算到设计分辨率坐标系里。
   * 设计宽度随屏幕比例变化，所以边界一律读运行时尺寸，不用常量。
   */
  private layout(): void {
    const scale = this.scene.scale;
    const displayScale = scale.displayScale;
    const scaleToDesign = displayScale.x > 0 ? 1 / displayScale.x : 1;
    const safe = this.platform.getSafeArea();

    const width = scale.width;
    const height = scale.height;

    const safeTop = safe.top * scaleToDesign;
    const safeBottom = safe.bottom * scaleToDesign;
    // 安全区过大时给出上下限，避免布局被挤成一团
    const topInset = Math.min(Math.max(safeTop, 16), height * 0.15);
    const bottomInset = Math.min(Math.max(safeBottom, 16), height * 0.18);

    const padX = Math.min(Math.max(safe.left * scaleToDesign, 0), width * 0.1) + 28;

    this.title.setPosition(padX, topInset);
    this.info.setPosition(padX, topInset + 36);
    // 底部居中，与左下角摇杆保持距离
    this.hint.setPosition(width / 2, height - bottomInset - 22);
  }

  destroy(): void {
    this.scene.scale.off('resize', this.layout, this);
    this.container.destroy(true);
  }
}
