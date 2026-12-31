import type { CatPack } from '../CatPack';

/**
 * 长毛狸花猫（深灰虎斑）。
 *
 * 在标准橘白猫之外新增的第二个角色。帧尺寸统一为 128×128（中大型体型），
 * 脚底基准线 y=96。八种动作均已提供（比橘白猫多一个「舔毛 wash」）。
 *
 * 帧尺寸与基准线同样不写死在代码里：加载时按图片真实尺寸与列/行数推算。
 */
export const greyTabbyPack: CatPack = {
  id: 'cat_tabby',
  name: '长毛狸花猫',
  root: 'assets/cats/cat_tabby',
  /** 素材内部脚底基准线：单帧 128×128 内 y=96 */
  footBaselineY: 96,
  /** 三分之四视角原图默认朝左 */
  artFacing: 'left',
  /** 1 = 原生像素，不缩放 */
  scale: 1,
  footprint: { x: 18, y: 10 },
  actions: {
    idle: { file: 'idle/cat_idle.png', columns: 4, rows: 2, frames: 8, frameRate: 5, loop: true },
    walk: { file: 'walk/cat_walk.png', columns: 4, rows: 2, frames: 8, frameRate: 12, loop: true },
    sit: { file: 'sit/cat_sit.png', columns: 3, rows: 2, frames: 6, frameRate: 5, loop: false },
    lie: { file: 'lie/cat_lie.png', columns: 3, rows: 2, frames: 6, frameRate: 5, loop: false },
    groom: { file: 'groom/cat_groom.png', columns: 3, rows: 2, frames: 6, frameRate: 6, loop: false },
    wash: { file: 'wash/cat_wash.png', columns: 3, rows: 2, frames: 6, frameRate: 6, loop: false },
    stretch: { file: 'stretch/cat_stretch.png', columns: 3, rows: 2, frames: 6, frameRate: 6, loop: false },
    sleep: { file: 'sleep/cat_sleep.png', columns: 4, rows: 1, frames: 4, frameRate: 3, loop: true }
  }
};
