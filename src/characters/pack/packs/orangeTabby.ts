import type { CatPack } from '../CatPack';

/**
 * 标准橘白猫。
 *
 * 七种动作的图集都已提供，每个动作 4×4 共 16 帧，单帧 96×96，脚底基准线 y=70。
 * 帧尺寸与基准线都不写死在代码里：加载时按图片真实尺寸与列/行数推算。
 *
 * 未提供的动作：get_up（起身）。状态机已预留该动作，素材补齐后在这里加一行即可，
 * 缺失时离开坐/趴会直接切到 walk，不做任何拉伸伪造。
 */
export const orangeTabbyPack: CatPack = {
  id: 'orange_tabby',
  name: '标准橘白猫',
  root: 'assets/cats/orange_tabby',
  /** 素材内部脚底基准线：单帧 96×96 内 y=70 */
  footBaselineY: 70,
  /** 三分之四视角原图默认朝左 */
  artFacing: 'left',
  /** 1 = 原生像素，不缩放 */
  scale: 1,
  footprint: { x: 14, y: 8 },
  actions: {
    idle: { file: 'idle/cat_idle.png', columns: 4, rows: 4, frames: 16, frameRate: 8, loop: true },
    walk: { file: 'walk/cat_walk.png', columns: 4, rows: 4, frames: 16, frameRate: 16, loop: true },
    sit: { file: 'sit/cat_sit.png', columns: 4, rows: 4, frames: 16, frameRate: 6, loop: false },
    lie: { file: 'lie/cat_lie.png', columns: 4, rows: 4, frames: 16, frameRate: 5, loop: false },
    groom: { file: 'groom/cat_groom.png', columns: 4, rows: 4, frames: 16, frameRate: 10, loop: false },
    stretch: { file: 'stretch/cat_stretch.png', columns: 4, rows: 4, frames: 16, frameRate: 12, loop: false },
    sleep: { file: 'sleep/cat_sleep.png', columns: 4, rows: 4, frames: 16, frameRate: 4, loop: true }
  }
};
