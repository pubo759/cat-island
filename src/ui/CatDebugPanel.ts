import Phaser from 'phaser';
import { Palette } from '../config/GameConfig';
import type { PlatformAdapter } from '../platform/PlatformAdapter';
import { CAT_STATE_CONFIG, type CatState } from '../characters/CatState';
import type { CatDebugApi } from '../characters/Cat';

/** 角色切换入口：面板据此显示可选角色，并把操作路由到当前角色 */
export interface CatRosterEntry {
  readonly id: string;
  readonly name: string;
}

export interface CatRoster {
  /** 全部可选角色 */
  readonly cats: readonly CatRosterEntry[];
  /** 当前角色 id */
  getCurrentId(): string;
  /** 当前角色的调试入口（动态，切换后指向新角色） */
  getDebug(): CatDebugApi;
  /** 切换当前角色 */
  switchTo(id: string): void;
}

/** 动作分组。get_up 是预留动作，素材没提供时按钮显示"缺"并禁用 */
const BASE_ACTIONS: readonly CatState[] = ['idle', 'walk', 'sit', 'lie'];
const LIFE_ACTIONS: readonly CatState[] = ['sleep', 'groom', 'wash', 'stretch', 'get_up'];

/** 播放速度档位 */
const SPEEDS = [0.5, 1, 2] as const;

const FONT = 'system-ui, -apple-system, sans-serif';
const TEXT_COLOR = '#fff6e5';
const TEXT_ON_ACCENT = '#2b3a32';

const PANEL_WIDTH = 300;
const PANEL_HEIGHT = 574;
const PADDING = 12;
const GAP = 6;
const COLUMN_WIDTH = (PANEL_WIDTH - PADDING * 2 - GAP) / 2;
const COLUMN_2_X = PADDING + COLUMN_WIDTH + GAP;
const TOGGLE_WIDTH = 92;
const TOGGLE_HEIGHT = 32;

interface UiButton {
  readonly rect: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  enabled: boolean;
}

/**
 * 猫咪动作调试面板（可展开 / 收起的浮层）。
 *
 * 收起时只在右上角留一个小入口；展开后提供：
 * - 角色切换：橘白猫 / 长毛狸花猫（切换后相机与输入都指向新角色）
 * - 基础动作：idle / walk / sit / lie
 * - 生活动作：sleep / groom(洗脸) / wash(舔毛) / stretch / get_up(预留)
 * - 测试控制：暂停 / 恢复、重播、上一帧、下一帧、0.5x / 1x / 2x、正常 / 测试模式
 * - 信息区：动作名、当前帧 / 总帧、速度、循环、暂停、模式、姿态
 *
 * 操作对象动态取 roster.debug，切换角色后立即生效；不同角色的可用动作不同，
 * 切换时会同步刷新按钮的可用状态。
 */
export class CatDebugPanel {
  private readonly scene: Phaser.Scene;
  private readonly platform: PlatformAdapter;
  private readonly roster: CatRoster;

  private readonly toggleLayer: Phaser.GameObjects.Container;
  private readonly toggleLabel: Phaser.GameObjects.Text;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly infoText: Phaser.GameObjects.Text;
  private readonly playButton: UiButton;
  private readonly modeNormalButton: UiButton;
  private readonly modeTestButton: UiButton;
  private readonly catButtons = new Map<string, UiButton>();
  private readonly actionButtons = new Map<CatState, UiButton>();
  private readonly speedButtons = new Map<number, UiButton>();

  private open = false;
  /** 上次刷新的内容指纹，避免每帧重复 setText */
  private lastKey = '';
  /** 上次刷新时的角色 id，切换角色时触发按钮可用性刷新 */
  private lastRosterId = '';

  constructor(scene: Phaser.Scene, platform: PlatformAdapter, roster: CatRoster) {
    this.scene = scene;
    this.platform = platform;
    this.roster = roster;

    // ---- 收起状态的入口按钮 ----
    const toggleBg = scene.add
      .rectangle(0, 0, TOGGLE_WIDTH, TOGGLE_HEIGHT, Palette.ink, 0.78)
      .setOrigin(0, 0)
      .setStrokeStyle(2, Palette.cream, 0.5)
      .setScrollFactor(0);
    this.toggleLabel = scene.add
      .text(TOGGLE_WIDTH / 2, TOGGLE_HEIGHT / 2, '动作调试', {
        fontFamily: FONT,
        fontSize: '13px',
        color: TEXT_COLOR
      })
      .setOrigin(0.5)
      .setScrollFactor(0);
    this.toggleLayer = scene.add.container(0, 0, [toggleBg, this.toggleLabel]);
    this.toggleLayer.setScrollFactor(0);
    this.toggleLayer.setDepth(11000);
    toggleBg.setInteractive({ useHandCursor: true });
    toggleBg.on(Phaser.Input.Events.POINTER_DOWN, () => this.setOpen(!this.open));

    // ---- 展开的面板 ----
    const panelBg = scene.add
      .rectangle(0, 0, PANEL_WIDTH, PANEL_HEIGHT, Palette.ink, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(2, Palette.cream, 0.35)
      .setScrollFactor(0);
    panelBg.setInteractive();

    this.panel = scene.add.container(0, 0, [panelBg]);
    this.panel.setScrollFactor(0);
    this.panel.setDepth(11001);
    this.panel.setVisible(false);

    this.addPanelText('猫咪动作调试', PADDING, 8, 14);

    // ---- 角色切换 ----
    this.addPanelText('角色', PADDING, 32, 11, 0.55);
    roster.cats.forEach((entry, index) => {
      const column = index % 2;
      const x = column === 0 ? PADDING : COLUMN_2_X;
      const y = 48;
      const button = this.createButton(x, y, COLUMN_WIDTH, 28, entry.name, 12, () => {
        this.roster.switchTo(entry.id);
        this.invalidate();
      });
      this.catButtons.set(entry.id, button);
    });

    // ---- 模式切换 ----
    this.addPanelText('模式', PADDING, 86, 11, 0.55);
    this.modeNormalButton = this.createButton(PADDING, 102, COLUMN_WIDTH, 26, '正常模式', 12, () => {
      this.roster.getDebug().setMode('normal');
      this.invalidate();
    });
    this.modeTestButton = this.createButton(COLUMN_2_X, 102, COLUMN_WIDTH, 26, '测试模式', 12, () => {
      this.roster.getDebug().setMode('test');
      this.invalidate();
    });

    // ---- 基础动作 ----
    this.addPanelText('基础动作', PADDING, 138, 11, 0.55);
    BASE_ACTIONS.forEach((state, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = column === 0 ? PADDING : COLUMN_2_X;
      const y = 154 + row * 36;
      const button = this.createButton(x, y, COLUMN_WIDTH, 30, CAT_STATE_CONFIG[state].label, 12, () => {
        if (this.roster.getDebug().play(state)) this.invalidate();
      });
      this.actionButtons.set(state, button);
    });

    // ---- 生活动作 ----
    this.addPanelText('生活动作', PADDING, 232, 11, 0.55);
    LIFE_ACTIONS.forEach((state, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = column === 0 ? PADDING : COLUMN_2_X;
      const y = 248 + row * 36;
      const button = this.createButton(x, y, COLUMN_WIDTH, 30, CAT_STATE_CONFIG[state].label, 12, () => {
        if (this.roster.getDebug().play(state)) this.invalidate();
      });
      this.actionButtons.set(state, button);
    });

    // ---- 测试控制 ----
    this.addPanelText('测试控制', PADDING, 362, 11, 0.55);
    this.playButton = this.createButton(PADDING, 378, 66, 28, '暂停', 12, () => {
      this.roster.getDebug().togglePause();
      this.invalidate();
    });
    this.createButton(84, 378, 54, 28, '重播', 11, () => {
      this.roster.getDebug().replay();
      this.invalidate();
    });
    this.createButton(144, 378, 60, 28, '上一帧', 11, () => {
      this.roster.getDebug().step(-1);
      this.invalidate();
    });
    this.createButton(210, 378, 78, 28, '下一帧', 11, () => {
      this.roster.getDebug().step(1);
      this.invalidate();
    });

    this.addPanelText('速度', PADDING, 420, 11, 0.55);
    SPEEDS.forEach((speed, index) => {
      const x = PADDING + index * 62;
      const button = this.createButton(x, 436, 56, 28, `${speed}x`, 11, () => {
        this.roster.getDebug().setSpeed(speed);
        this.invalidate();
      });
      this.speedButtons.set(speed, button);
    });

    this.infoText = this.addPanelText('', PADDING, 476, 11, 0.85);
    this.infoText.setLineSpacing(4);

    this.refreshActionAvailability();
    this.layout();
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.input.keyboard?.on('keydown-F1', this.toggle, this);
    scene.input.keyboard?.on('keydown-ESC', this.onEscape, this);
  }

  get isOpen(): boolean {
    return this.open;
  }

  toggle(): void {
    this.setOpen(!this.open);
  }

  /** 每帧刷新信息区（收起时不做事） */
  refresh(): void {
    if (!this.open) return;

    if (this.lastRosterId !== this.roster.getCurrentId()) {
      this.lastRosterId = this.roster.getCurrentId();
      this.refreshActionAvailability();
    }

    const info = this.roster.getDebug().info;
    const key = [
      info.state,
      info.frame,
      info.totalFrames,
      info.speed,
      info.paused,
      info.mode,
      info.pose,
      info.movement,
      info.transient
    ].join('|');
    if (key === this.lastKey) return;
    this.lastKey = key;

    this.infoText.setText(
      [
        `动作 ${info.label}（${info.state}）`,
        `帧 ${info.frame}/${info.totalFrames} · ${info.frameRate}fps`,
        `速度 ${info.speed}x · 循环 ${info.loop ? '是' : '否'}`,
        `播放 ${info.paused ? '已暂停' : '播放中'}`,
        `模式 ${info.mode === 'test' ? '测试（手动优先）' : '正常（自主行为）'}`,
        `姿态 ${info.pose} · 移动 ${info.movement === 'moving' ? '是' : '否'}`
      ].join('\n')
    );

    this.playButton.label.setText(info.paused ? '播放' : '暂停');
    this.setActive(this.modeNormalButton, info.mode === 'normal');
    this.setActive(this.modeTestButton, info.mode === 'test');
    for (const [id, button] of this.catButtons) {
      this.setActive(button, id === this.roster.getCurrentId());
    }
    for (const [state, button] of this.actionButtons) {
      this.setActive(button, button.enabled && info.state === state);
    }
    for (const [speed, button] of this.speedButtons) {
      this.setActive(button, Math.abs(info.speed - speed) < 0.001);
    }
  }

  destroy(): void {
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.scene.input.keyboard?.off('keydown-F1', this.toggle, this);
    this.scene.input.keyboard?.off('keydown-ESC', this.onEscape, this);
    this.toggleLayer.destroy(true);
    this.panel.destroy(true);
  }

  private onEscape(): void {
    if (this.open) this.setOpen(false);
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.panel.setVisible(open);
    this.toggleLabel.setText(open ? '收起面板' : '动作调试');
    this.invalidate();
    this.refresh();
  }

  private invalidate(): void {
    this.lastKey = '';
  }

  /** 切换角色后刷新动作按钮的可用状态（不同角色缺的动作不同） */
  private refreshActionAvailability(): void {
    for (const [state, button] of this.actionButtons) {
      this.setEnabled(button, this.roster.getDebug().has(state));
    }
  }

  private setEnabled(button: UiButton, enabled: boolean): void {
    button.enabled = enabled;
    if (enabled) {
      button.rect.setInteractive({ useHandCursor: true });
      button.rect.setFillStyle(Palette.ink, 0.6);
      button.rect.setStrokeStyle(1, Palette.cream, 0.18);
      button.label.setAlpha(1);
    } else {
      button.rect.disableInteractive();
      button.rect.setFillStyle(Palette.ink, 0.22);
      button.rect.setStrokeStyle(1, Palette.cream, 0.1);
      button.label.setAlpha(0.38);
    }
  }

  /** 面板与入口按钮的位置：贴右上角，并按安全区内缩；窗口比例变化时重排 */
  private layout(): void {
    const scale = this.scene.scale;
    const displayScale = scale.displayScale;
    const toDesign = displayScale.x > 0 ? 1 / displayScale.x : 1;
    const safe = this.platform.getSafeArea();

    const width = scale.width;
    const height = scale.height;

    const topInset = Math.min(Math.max(safe.top * toDesign, 12), height * 0.14);
    const rightInset = Math.min(Math.max(safe.right * toDesign, 0), width * 0.08) + 18;

    this.toggleLayer.setPosition(width - rightInset - TOGGLE_WIDTH, topInset);

    const panelX = width - rightInset - PANEL_WIDTH;
    const panelY = Math.max(12, Math.min(topInset + TOGGLE_HEIGHT + 8, height - PANEL_HEIGHT - 12));
    this.panel.setPosition(panelX, panelY);
  }

  private addPanelText(
    text: string,
    x: number,
    y: number,
    size: number,
    alpha = 1
  ): Phaser.GameObjects.Text {
    const label = this.scene.add.text(x, y, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color: TEXT_COLOR
    });
    label.setAlpha(alpha);
    label.setScrollFactor(0);
    this.panel.add(label);
    return label;
  }

  private createButton(
    x: number,
    y: number,
    width: number,
    height: number,
    caption: string,
    fontSize: number,
    onClick: () => void
  ): UiButton {
    const rect = this.scene.add
      .rectangle(x, y, width, height, Palette.ink, 0.6)
      .setOrigin(0, 0)
      .setStrokeStyle(1, Palette.cream, 0.18)
      .setScrollFactor(0);
    const label = this.scene.add
      .text(x + width / 2, y + height / 2, caption, {
        fontFamily: FONT,
        fontSize: `${fontSize}px`,
        color: TEXT_COLOR
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.panel.add([rect, label]);
    rect.setInteractive({ useHandCursor: true });
    rect.on(Phaser.Input.Events.POINTER_DOWN, onClick);

    return { rect, label, enabled: true };
  }

  private setActive(button: UiButton, active: boolean): void {
    button.rect.setFillStyle(active ? Palette.grassBase : Palette.ink, active ? 0.9 : 0.6);
    button.label.setColor(active ? TEXT_ON_ACCENT : TEXT_COLOR);
  }
}
