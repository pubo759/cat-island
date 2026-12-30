import Phaser from 'phaser';
import { SceneKeys, Palette } from '../config/GameConfig';
import { CatAssets, TextureKeys } from '../config/Assets';

/** 草地瓦片边长，贴图可平铺无缝 */
const GRASS_TILE = 64;

/**
 * 启动场景：在本阶段承担"资源生成"的职责。
 *
 * 因为不允许一次性产出大量美术资源，所有纹理都用 Graphics 代码画出来，
 * 再 generateTexture 固化成纹理。相比每帧执行 Graphics 绘制指令，
 * 预生成纹理的渲染开销低得多，对低配设备更友好。
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SceneKeys.BOOT);
  }

  /**
   * 先取角色包清单。
   * PreloadScene 需要按 manifest 里的帧规格去切图集，所以这一步必须在它之前完成。
   */
  preload(): void {
    this.load.json(CatAssets.manifestKey, CatAssets.manifestPath);
  }

  create(): void {
    this.buildTextures();
    this.scene.start(SceneKeys.PRELOAD);
  }

  private buildTextures(): void {
    // 热更新时纹理可能已存在，跳过重建
    if (this.textures.exists(TextureKeys.CAT)) return;

    const g = this.make.graphics({ x: 0, y: 0 });

    this.createGrassTexture(g);
    this.createFlowerTexture(g, TextureKeys.FLOWER_PINK, Palette.flowerPink);
    this.createFlowerTexture(g, TextureKeys.FLOWER_YELLOW, Palette.flowerYellow);
    this.createRockTexture(g);
    this.createCatTexture(g);

    g.destroy();
  }

  /** 草地：底色 + 深浅斑点，形成细碎质感 */
  private createGrassTexture(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    g.fillStyle(Palette.grassBase, 1);
    g.fillRect(0, 0, GRASS_TILE, GRASS_TILE);

    let seed = 1337;
    const rand = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };

    for (let i = 0; i < 26; i++) {
      const x = rand() * GRASS_TILE;
      const y = rand() * GRASS_TILE;
      const r = 1 + rand() * 2.2;
      const isLight = rand() > 0.5;
      g.fillStyle(isLight ? Palette.grassLight : Palette.grassDark, isLight ? 0.5 : 0.35);
      g.fillCircle(x, y, r);
    }

    g.generateTexture(TextureKeys.GRASS, GRASS_TILE, GRASS_TILE);
  }

  /** 花：四瓣 + 花心 */
  private createFlowerTexture(g: Phaser.GameObjects.Graphics, key: string, color: number): void {
    g.clear();
    const cx = 12;
    const cy = 12;

    g.fillStyle(color, 1);
    g.fillCircle(cx, cy - 5, 4);
    g.fillCircle(cx, cy + 5, 4);
    g.fillCircle(cx - 5, cy, 4);
    g.fillCircle(cx + 5, cy, 4);
    g.fillStyle(Palette.cream, 1);
    g.fillCircle(cx, cy, 3);

    g.generateTexture(key, 24, 24);
  }

  /** 石头：一个压扁的椭圆加一点高光 */
  private createRockTexture(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    g.fillStyle(Palette.rock, 1);
    g.fillEllipse(14, 12, 26, 16);
    g.fillStyle(0xffffff, 0.25);
    g.fillEllipse(11, 9, 12, 6);

    g.generateTexture(TextureKeys.ROCK, 28, 22);
  }

  /**
   * 小猫：全部用填充几何拼出，默认朝右。
   * 尺寸 72x76，原点在场景里设为脚底。
   */
  private createCatTexture(g: Phaser.GameObjects.Graphics): void {
    g.clear();

    const fur = 0xe8a45c;
    const furDark = 0xd18f4a;
    const earInner = 0xf2b8c6;

    // 尾巴（朝左后方翘起）
    g.fillStyle(furDark, 1);
    g.fillCircle(16, 40, 5);
    g.fillCircle(12, 33, 5);
    g.fillCircle(11, 26, 4.5);

    // 身体
    g.fillStyle(fur, 1);
    g.fillEllipse(38, 52, 42, 32);

    // 后腿
    g.fillStyle(furDark, 1);
    g.fillEllipse(30, 66, 16, 14);
    g.fillEllipse(48, 66, 16, 14);

    // 头
    g.fillStyle(fur, 1);
    g.fillCircle(38, 30, 17);

    // 耳朵
    g.fillStyle(fur, 1);
    g.fillTriangle(24, 22, 27, 6, 38, 18);
    g.fillTriangle(52, 22, 49, 6, 38, 18);
    g.fillStyle(earInner, 1);
    g.fillTriangle(27, 20, 28, 11, 35, 18);
    g.fillTriangle(49, 20, 48, 11, 41, 18);

    // 眼睛
    g.fillStyle(0x3a2e26, 1);
    g.fillCircle(33, 29, 2.6);
    g.fillCircle(44, 29, 2.6);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(33.8, 28.2, 1);
    g.fillCircle(44.8, 28.2, 1);

    // 鼻子
    g.fillStyle(0xd98a93, 1);
    g.fillTriangle(36, 35, 40, 35, 38, 37.5);

    g.generateTexture(TextureKeys.CAT, 72, 76);
  }
}
