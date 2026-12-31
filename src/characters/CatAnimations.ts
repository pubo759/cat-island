import type { CatState } from './CatState';

/**
 * 纹理键与动画键。
 *
 * 都带上角色包 id 作为命名空间：多只猫同时存在时，各自的图集与动画互不覆盖，
 * 新增角色不需要改这里的任何代码。
 */
export function catTextureKey(packId: string, state: CatState): string {
  return `cat.${packId}.${state}`;
}

export function catAnimKey(packId: string, state: CatState): string {
  return `cat.${packId}.${state}.anim`;
}
