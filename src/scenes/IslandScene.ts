/// <reference types="vite/client" />
import Phaser from 'phaser';
import { SceneKeys, WORLD_HEIGHT, WORLD_WIDTH } from '../config/GameConfig';
import { GameManager } from '../core/GameManager';
import { SAVE_VERSION } from '../core/types';
import { Cat } from '../characters/Cat';
import type { CatDebugApi } from '../characters/Cat';
import { getCatPack, listCatPacks } from '../characters/pack/CatPack';
import { Island } from '../world/Island';
import { CameraController } from '../camera/CameraController';
import { InputManager } from '../input/InputManager';
import { Hud } from '../ui/Hud';
import { CatDebugPanel, type CatRoster } from '../ui/CatDebugPanel';

/**
 * 主场景：岛屿 + 可移动的小猫。
 *
 * 场景只负责"组装"：创建世界、角色、相机、输入、HUD，
 * 每帧把输入向量交给角色。具体逻辑都在各自模块里，便于后续拆分。
 */
export class IslandScene extends Phaser.Scene {
  private island!: Island;
  private cats: Cat[] = [];
  private currentCat!: Cat;
  private cameraController!: CameraController;
  private inputManager!: InputManager;
  private hud!: Hud;
  private debugPanel!: CatDebugPanel;
  private autosaveTimer?: Phaser.Time.TimerEvent;
  /** 平台信息（只算一次），调试信息在其后追加 */
  private infoBase = '';
  private lastDebugLabel = '';

  constructor() {
    super(SceneKeys.ISLAND);
  }

  create(): void {
    const manager = GameManager.instance;

    this.island = new Island(this);
    this.cameraController = new CameraController(this, this.island.bounds);

    const saved = manager.loadPlayer();
    const spawnX = saved ? saved.x : WORLD_WIDTH / 2;
    const spawnY = saved ? saved.y : WORLD_HEIGHT / 2;
    const facing = saved ? saved.facing : 1;

    // 两只猫同时在场：橘白猫（默认）在存档/中心位置，狸花猫在其右下方偏移处。
    // 素材缺失的角色会被 Cat 安全地退化为占位纹理，不影响另一只。
    const orangePack = getCatPack('orange_tabby') ?? listCatPacks()[0];
    const tabbyPack = getCatPack('cat_tabby');
    this.cats = [new Cat(this, spawnX, spawnY, facing, orangePack)];
    if (tabbyPack) this.cats.push(new Cat(this, spawnX + 150, spawnY + 96, facing, tabbyPack));
    this.currentCat = this.cats[0];

    this.cameraController.follow(this.currentCat.sprite);

    this.inputManager = new InputManager(this, manager.platform);

    this.hud = new Hud(this, manager.platform);
    // 动作调试面板：默认收起，只在右上角留一个入口，不影响正常游戏
    const roster: CatRoster = {
      cats: this.cats.map((cat) => ({ id: cat.packId, name: cat.packName })),
      getCurrentId: () => this.currentCat.packId,
      getDebug: () => this.currentCat.debug,
      switchTo: (id) => this.switchCat(id)
    };
    this.debugPanel = new CatDebugPanel(this, manager.platform, roster);

    // 调试：开发模式下把角色与面板挂到 window，便于自动化验收直接读取动作状态
    if (import.meta.env.DEV) {
      const debugWindow = window as unknown as {
        __cat?: Cat;
        __cats?: Cat[];
        __catDebug?: CatDebugApi;
        __catPanel?: CatDebugPanel;
      };
      debugWindow.__cat = this.currentCat;
      debugWindow.__cats = this.cats;
      debugWindow.__catDebug = this.currentCat.debug;
      debugWindow.__catPanel = this.debugPanel;
    }

    const screen = manager.platform.getScreenInfo();
    this.infoBase = `平台 ${manager.platform.type} · ${Math.round(screen.width)}×${Math.round(screen.height)} @${screen.pixelRatio.toFixed(2)}x`;
    this.hud.setInfo(this.infoBase);

    // 每 5 秒自动存档，避免意外关闭页面丢失位置
    this.autosaveTimer = this.time.addEvent({
      delay: 5000,
      loop: true,
      callback: () => this.persist()
    });

    // 切后台时立即存档。用引擎事件而不是直接监听浏览器事件，保持平台无关。
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.persist, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  update(_time: number, delta: number): void {
    // 限制单帧步长，切后台回来或卡顿时角色不会瞬移
    const dtSeconds = Math.min(delta, 50) / 1000;
    const dir = this.inputManager.getMoveVector();
    // 当前角色由输入驱动；其余角色传零向量，让它们进入自主行为
    for (const cat of this.cats) {
      cat.move(cat === this.currentCat ? dir : { x: 0, y: 0 }, dtSeconds, this.island.bounds);
    }
    this.debugPanel.refresh();
    this.showDebugLabel();
  }

  /** 调试信息：动作与当前帧，变化时才重设文字，避免每帧重建字符串 */
  private showDebugLabel(): void {
    const label = this.currentCat.debugLabel;
    if (label === this.lastDebugLabel) return;
    this.lastDebugLabel = label;
    this.hud.setInfo(`${this.infoBase} · 动作 ${label}`);
  }

  /** 切换当前操作角色：相机与输入一起切过去，另一只猫继续自主行为 */
  private switchCat(id: string): void {
    const next = this.cats.find((cat) => cat.packId === id);
    if (!next || next === this.currentCat) return;
    this.currentCat = next;
    this.lastDebugLabel = '';
    this.cameraController.follow(next.sprite);
  }

  private persist(): void {
    GameManager.instance.savePlayer({
      version: SAVE_VERSION,
      x: this.currentCat.x,
      y: this.currentCat.y,
      facing: this.currentCat.direction,
      savedAt: Date.now()
    });
  }

  private onShutdown(): void {
    this.persist();
    this.autosaveTimer?.remove();
    this.autosaveTimer = undefined;
    this.game.events.off(Phaser.Core.Events.HIDDEN, this.persist, this);
    this.events.off(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
    this.inputManager.destroy();
    this.hud.destroy();
    this.debugPanel.destroy();
    this.island.destroy();
  }
}
