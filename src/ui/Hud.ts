import Phaser from 'phaser';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { DESIGN_HEIGHT, DESIGN_WIDTH, Palette } from '../config/GameConfig';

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

    const hint = scene.add.text(0, 0, 'WASD / 方向键移动 · 手机使用左下摇杆', {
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
   */
  private layout(): void {
    const displayScale = this.scene.scale.displayScale;
    const scaleToDesign = displayScale.x > 0 ? 1 / displayScale.x : 1;
    const safe = this.platform.getSafeArea();

    const safeTop = safe.top * scaleToDesign;
    const safeBottom = safe.bottom * scaleToDesign;
    // 安全区过大时给出上下限，避免布局被挤成一团
    const topInset = Math.min(Math.max(safeTop, 16), DESIGN_HEIGHT * 0.15);
    const bottomInset = Math.min(Math.max(safeBottom, 16), DESIGN_HEIGHT * 0.18);

    const padX = Math.min(Math.max(safe.left * scaleToDesign, 0), DESIGN_WIDTH * 0.1) + 28;

    this.title.setPosition(padX, topInset);
    this.info.setPosition(padX, topInset + 36);
    // 底部居中，与左下角摇杆保持距离
    this.hint.setPosition(DESIGN_WIDTH / 2, DESIGN_HEIGHT - bottomInset - 22);
  }

  destroy(): void {
    this.scene.scale.off('resize', this.layout, this);
    this.container.destroy(true);
  }
}
