import Phaser from 'phaser';
import { DESIGN_HEIGHT, resolveDesignWidth, Palette } from './config/GameConfig';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { IslandScene } from './scenes/IslandScene';

/**
 * 游戏入口。
 *
 * 缩放策略：FIT + 居中 + 动态设计宽度。
 * 高度始终固定 720，宽度按当前屏幕比例算，于是设计区比例和屏幕比例一致，
 * FIT 等比缩放后画布正好铺满屏幕（手机横屏不再有左右黑边，桌面拉窗口也铺满），
 * 同时所有坐标仍在"设计像素"体系内，触控换算不受影响。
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
    width: resolveDesignWidth(window.innerWidth, window.innerHeight),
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

const game = new Phaser.Game(config);

/**
 * 视口比例变化（手机旋转、桌面拖动窗口）时重算设计宽度。
 * 只在比例有明显变化时才改，避免地址栏收放这类小幅抖动触发重建。
 */
window.addEventListener('resize', () => {
  const scale = game.scale;
  if (!scale || !scale.width) return;

  const width = resolveDesignWidth(window.innerWidth, window.innerHeight);
  if (Math.abs(scale.width - width) < 2) return;

  scale.setGameSize(width, DESIGN_HEIGHT);
});
