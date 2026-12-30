import Phaser from 'phaser';
import { CatAssets } from '../config/Assets';

/** 角色朝向。顺序必须与 manifest.directions 一致，行号即索引。 */
export type CatDirection = 'down' | 'up' | 'left' | 'right';

/** 角色动作状态。第一版只有待机与行走，坐下/睡觉等后续按需扩展。 */
export const CAT_STATES = ['idle', 'walk'] as const;
export type CatState = (typeof CAT_STATES)[number];

export interface CatAnimationSpec {
  /** 该动画在一条方向行内的起始列 */
  readonly start: number;
  /** 帧数 */
  readonly count: number;
  readonly frameRate: number;
  /** -1 表示无限循环 */
  readonly repeat: number;
}

/**
 * 角色包清单（manifest.json）。
 *
 * 这是 3D 烘焙管线与游戏之间的唯一接口：游戏端只认识这个结构与图集图片，
 * 不关心帧是 Blender 渲染的还是手工绘制的。新增角色或替换绑定都只换文件。
 */
export interface CatManifest {
  readonly id: string;
  readonly version: number;
  /** 图集文件名，相对 manifest 所在目录 */
  readonly image: string;
  readonly frame: {
    readonly width: number;
    readonly height: number;
    readonly columns: number;
    readonly rows: number;
  };
  /** 脚底锚点在单帧内的归一化坐标 */
  readonly anchor: { readonly x: number; readonly y: number };
  /** 脚印半宽/半高（世界像素），决定角色能贴到世界边缘多近 */
  readonly footprint: { readonly x: number; readonly y: number };
  /** 显示缩放 */
  readonly scale: number;
  readonly directions: readonly CatDirection[];
  readonly animations: Readonly<Record<CatState, CatAnimationSpec>>;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value > 0;
}

function isPair(value: unknown): value is { x: number; y: number } {
  if (!value || typeof value !== 'object') return false;
  const pair = value as { x?: unknown; y?: unknown };
  return isFiniteNumber(pair.x) && isFiniteNumber(pair.y);
}

function isAnimationSpec(value: unknown): value is CatAnimationSpec {
  if (!value || typeof value !== 'object') return false;
  const spec = value as Record<string, unknown>;
  return (
    isFiniteNumber(spec.start) &&
    isPositiveInteger(spec.count) &&
    isFiniteNumber(spec.frameRate) &&
    isFiniteNumber(spec.repeat)
  );
}

const KNOWN_DIRECTIONS: readonly CatDirection[] = ['down', 'up', 'left', 'right'];

/**
 * 校验并解析 manifest。
 * manifest 属于外部数据（由烘焙工具产出），字段不合法时返回 null，
 * 调用方据此退回程序化生成的占位纹理，避免整局游戏因为一个坏文件崩掉。
 */
export function parseCatManifest(raw: unknown): CatManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;

  const frame = data.frame as Record<string, unknown> | undefined;
  if (
    typeof data.id !== 'string' ||
    typeof data.image !== 'string' ||
    !frame ||
    !isPositiveInteger(frame.width) ||
    !isPositiveInteger(frame.height) ||
    !isPositiveInteger(frame.columns) ||
    !isPositiveInteger(frame.rows) ||
    !isPair(data.anchor) ||
    !isPair(data.footprint) ||
    !isFiniteNumber(data.scale) ||
    !Array.isArray(data.directions)
  ) {
    return null;
  }

  const directions = data.directions.filter(
    (dir): dir is CatDirection => typeof dir === 'string' && KNOWN_DIRECTIONS.includes(dir as CatDirection)
  );
  if (directions.length !== data.directions.length || directions.length === 0) return null;

  const animations = data.animations as Record<string, unknown> | undefined;
  if (!animations) return null;
  for (const state of CAT_STATES) {
    if (!isAnimationSpec(animations[state])) return null;
  }

  return {
    id: data.id,
    version: isFiniteNumber(data.version) ? data.version : 1,
    image: data.image,
    frame: {
      width: frame.width,
      height: frame.height,
      columns: frame.columns,
      rows: frame.rows
    },
    anchor: data.anchor,
    footprint: data.footprint,
    scale: data.scale,
    directions,
    animations: animations as unknown as Record<CatState, CatAnimationSpec>
  };
}

/**
 * 从场景缓存里取出 manifest。
 * 加载发生在 BootScene（见 CatAssets.manifestPath），这里只做解析。
 */
export function readCatManifest(scene: Phaser.Scene): CatManifest | null {
  const raw = scene.cache.json.get(CatAssets.manifestKey) as unknown;
  const manifest = parseCatManifest(raw);
  if (!manifest) {
    console.warn('[cat] 角色包 manifest 缺失或格式不合法，退回占位纹理');
  }
  return manifest;
}
