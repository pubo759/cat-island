import Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH, Palette } from './config/GameConfig';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { IslandScene } from './scenes/IslandScene';

/**
 * 游戏入口。
 *
 * 缩放策略用 FIT + 居中：以 720×1280 竖屏为设计基准，
 * 在不同比例的屏幕上等比缩放并留边，保证手机与桌面浏览器布局一致，
 * 也不会因为变形影响触控坐标换算。
 *
 * 低配优化：roundPixels 减少半像素采样，powerPreference 让浏览器优先用集成显卡。
 */
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: Palette.background,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: DESIGN_WIDTH,
    height: DESIGN_HEIGHT
  },
  render: {
    antialias: true,
    roundPixels: true,
    powerPreference: 'low-power'
  },
  fps: {
    target: 60,
    min: 30
  },
  scene: [BootScene, PreloadScene, IslandScene]
};

new Phaser.Game(config);
