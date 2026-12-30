import Phaser from 'phaser';
import { SceneKeys, WORLD_HEIGHT, WORLD_WIDTH } from '../config/GameConfig';
import { GameManager } from '../core/GameManager';
import { SAVE_VERSION } from '../core/types';
import { Cat } from '../characters/Cat';
import { Island } from '../world/Island';
import { CameraController } from '../camera/CameraController';
import { InputManager } from '../input/InputManager';
import { Hud } from '../ui/Hud';

/**
 * 主场景：岛屿 + 可移动的小猫。
 *
 * 场景只负责"组装"：创建世界、角色、相机、输入、HUD，
 * 每帧把输入向量交给角色。具体逻辑都在各自模块里，便于后续拆分。
 */
export class IslandScene extends Phaser.Scene {
  private island!: Island;
  private cat!: Cat;
  private cameraController!: CameraController;
  private inputManager!: InputManager;
  private hud!: Hud;
  private autosaveTimer?: Phaser.Time.TimerEvent;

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
    this.cat = new Cat(this, spawnX, spawnY, saved ? saved.facing : 1);

    this.cameraController.follow(this.cat.sprite);

    this.inputManager = new InputManager(this);

    this.hud = new Hud(this, manager.platform);
    const screen = manager.platform.getScreenInfo();
    this.hud.setInfo(
      `平台 ${manager.platform.type} · ${Math.round(screen.width)}×${Math.round(screen.height)} @${screen.pixelRatio.toFixed(2)}x`
    );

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
    const dir = this.inputManager.getMoveVector(this.cat.x, this.cat.y);
    this.cat.move(dir, dtSeconds, this.island.bounds);
  }

  private persist(): void {
    GameManager.instance.savePlayer({
      version: SAVE_VERSION,
      x: this.cat.x,
      y: this.cat.y,
      facing: this.cat.direction,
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
    this.island.destroy();
  }
}
