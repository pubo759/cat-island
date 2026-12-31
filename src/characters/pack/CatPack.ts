import type { CatState } from '../CatState';
import { orangeTabbyPack } from './packs/orangeTabby';

/**
 * 单个动作的动画配置。
 *
 * 刻意不写帧宽高：加载后按图片真实尺寸与列/行数推算，
 * 换素材时不需要回来改这里的数字。
 */
export interface CatActionSpec {
  /** 相对角色包根目录的文件路径，例如 `idle/cat_idle.png` */
  readonly file: string;
  /** 图集列数 */
  readonly columns: number;
  /** 图集行数 */
  readonly rows: number;
  /** 参与播放的帧数（可以少于 列×行） */
  readonly frames: number;
  /** 帧率（FPS），每个动作独立设置 */
  readonly frameRate: number;
  /** true 循环播放；false 单次播放 */
  readonly loop: boolean;
}

/** 美术的默认朝向：决定角色面向另一侧时是否需要水平翻转 */
export type CatArtFacing = 'left' | 'right';

/**
 * 角色包：一只猫的外观数据 + 动画配置。
 *
 * 这里只有"长什么样、怎么播"，没有"什么时候播"——
 * 状态机与行为逻辑都不认识具体某只猫，只认识 CatState。
 * 新增一只猫 = 加一个 pack 文件并登记到 PACKS，不需要改任何逻辑代码。
 */
export interface CatPack {
  /** 唯一 id，同时用作纹理键与动画键的命名空间 */
  readonly id: string;
  readonly name: string;
  /** 资源根目录（相对项目根） */
  readonly root: string;
  /** 脚底基准线在单帧内的 y（像素）。锚点 = footBaselineY / 实际帧高 */
  readonly footBaselineY: number;
  readonly artFacing: CatArtFacing;
  /** 显示缩放。像素美术请用整数倍，否则会被插值糊掉 */
  readonly scale: number;
  /** 脚印半宽/半高（世界像素），决定角色能贴到世界边缘多近 */
  readonly footprint: { readonly x: number; readonly y: number };
  /** 该角色已提供的动作。未登记的动作视为"没有素材"，状态机不会进入 */
  readonly actions: Readonly<Partial<Record<CatState, CatActionSpec>>>;
}

/** 已登记的角色包。顺序即优先级，第一项为默认角色（保持橘白猫，不破坏原有默认） */
const PACKS: readonly CatPack[] = [orangeTabbyPack];

export function listCatPacks(): readonly CatPack[] {
  return PACKS;
}

export function getCatPack(id: string): CatPack | null {
  return PACKS.find((pack) => pack.id === id) ?? null;
}

export function getDefaultCatPack(): CatPack {
  return PACKS[0];
}
