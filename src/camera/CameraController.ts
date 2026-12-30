import Phaser from 'phaser';

/**
 * 相机控制。
 *
 * 把跟随、边界、缩放这些参数集中在这里，避免场景里到处写 cameras.main 配置。
 * 低配设备上关掉相机死区外的多余效果，只保留基础跟随。
 */
export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;

  constructor(scene: Phaser.Scene, bounds: Phaser.Geom.Rectangle) {
    this.camera = scene.cameras.main;
    this.camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    this.camera.setRoundPixels(true);
  }

  /** 跟随目标，带轻微缓动，避免角色移动时画面生硬 */
  follow(target: Phaser.GameObjects.GameObject): void {
    this.camera.startFollow(target, true, 0.12, 0.12);
  }

  stopFollow(): void {
    this.camera.stopFollow();
  }
}
