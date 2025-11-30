import Phaser from "phaser";
import { EventBus, GameEvents } from "../EventBus";

/**
 * PreloaderScene - Asset loading scene
 *
 * Loads all game assets and displays a loading progress bar.
 * Also generates placeholder graphics for the snake game.
 */
export class PreloaderScene extends Phaser.Scene {
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;
  private percentText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: "PreloaderScene" });
  }

  preload(): void {
    this.createLoadingBar();
    this.generateGameGraphics();
    this.setupLoadEvents();
  }

  private createLoadingBar(): void {
    const { width, height } = this.cameras.main;
    const centerX = width / 2;
    const centerY = height / 2;

    // Progress box background
    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x222222, 0.8);
    this.progressBox.fillRoundedRect(centerX - 160, centerY - 25, 320, 50, 8);

    // Progress bar
    this.progressBar = this.add.graphics();

    // Loading text
    this.loadingText = this.add.text(centerX, centerY - 50, "Loading...", {
      font: "20px Arial",
      color: "#ffffff",
    });
    this.loadingText.setOrigin(0.5);

    // Percent text
    this.percentText = this.add.text(centerX, centerY, "0%", {
      font: "18px Arial",
      color: "#ffffff",
    });
    this.percentText.setOrigin(0.5);
  }

  private setupLoadEvents(): void {
    this.load.on("progress", (value: number) => {
      const { width, height } = this.cameras.main;
      const centerX = width / 2;
      const centerY = height / 2;

      this.progressBar.clear();
      this.progressBar.fillStyle(0x4ecdc4, 1);
      this.progressBar.fillRoundedRect(
        centerX - 150,
        centerY - 15,
        300 * value,
        30,
        4
      );

      this.percentText.setText(`${Math.floor(value * 100)}%`);
    });

    this.load.on("complete", () => {
      this.progressBar.destroy();
      this.progressBox.destroy();
      this.loadingText.destroy();
      this.percentText.destroy();
    });
  }

  private generateGameGraphics(): void {
    // Generate snake head texture
    const headGraphics = this.make.graphics({ x: 0, y: 0 });
    headGraphics.fillStyle(0x4ecdc4, 1);
    headGraphics.fillRoundedRect(0, 0, 20, 20, 4);
    headGraphics.fillStyle(0xffffff, 1);
    headGraphics.fillCircle(14, 6, 3); // Eye
    headGraphics.generateTexture("snakeHead", 20, 20);
    headGraphics.destroy();

    // Generate snake body texture
    const bodyGraphics = this.make.graphics({ x: 0, y: 0 });
    bodyGraphics.fillStyle(0x45b7aa, 1);
    bodyGraphics.fillRoundedRect(0, 0, 18, 18, 3);
    bodyGraphics.generateTexture("snakeBody", 18, 18);
    bodyGraphics.destroy();

    // Generate enemy snake head
    const enemyHeadGraphics = this.make.graphics({ x: 0, y: 0 });
    enemyHeadGraphics.fillStyle(0xff6b6b, 1);
    enemyHeadGraphics.fillRoundedRect(0, 0, 20, 20, 4);
    enemyHeadGraphics.fillStyle(0xffffff, 1);
    enemyHeadGraphics.fillCircle(14, 6, 3);
    enemyHeadGraphics.generateTexture("enemySnakeHead", 20, 20);
    enemyHeadGraphics.destroy();

    // Generate enemy snake body
    const enemyBodyGraphics = this.make.graphics({ x: 0, y: 0 });
    enemyBodyGraphics.fillStyle(0xcc5555, 1);
    enemyBodyGraphics.fillRoundedRect(0, 0, 18, 18, 3);
    enemyBodyGraphics.generateTexture("enemySnakeBody", 18, 18);
    enemyBodyGraphics.destroy();

    // Generate egg textures for different types
    const eggTypes = [
      { key: "eggNormal", color: 0xff6b6b },
      { key: "eggBonus", color: 0xffd93d },
      { key: "eggSpeedBoost", color: 0x6bcb77 },
      { key: "eggSpeedSlow", color: 0x4d96ff },
      { key: "eggGrowth", color: 0x9b59b6 },
      { key: "eggGhost", color: 0xbdc3c7 },
      { key: "eggShield", color: 0x00bcd4 },
      { key: "eggMagnet", color: 0xe91e63 },
    ];

    eggTypes.forEach(({ key, color }) => {
      const eggGraphics = this.make.graphics({ x: 0, y: 0 });
      eggGraphics.fillStyle(color, 1);
      eggGraphics.fillCircle(10, 10, 8);
      eggGraphics.lineStyle(2, 0xffffff, 0.5);
      eggGraphics.strokeCircle(10, 10, 8);
      eggGraphics.generateTexture(key, 20, 20);
      eggGraphics.destroy();
    });

    // Generate grid tile
    const gridGraphics = this.make.graphics({ x: 0, y: 0 });
    gridGraphics.fillStyle(0x16213e, 1);
    gridGraphics.fillRect(0, 0, 20, 20);
    gridGraphics.lineStyle(1, 0x1a1a2e, 0.5);
    gridGraphics.strokeRect(0, 0, 20, 20);
    gridGraphics.generateTexture("gridTile", 20, 20);
    gridGraphics.destroy();

    // Generate effects
    const shieldGraphics = this.make.graphics({ x: 0, y: 0 });
    shieldGraphics.lineStyle(3, 0x00bcd4, 0.8);
    shieldGraphics.strokeCircle(15, 15, 12);
    shieldGraphics.generateTexture("shieldEffect", 30, 30);
    shieldGraphics.destroy();
  }

  create(): void {
    EventBus.emit(GameEvents.SCENE_READY, "PreloaderScene");
    EventBus.emit(GameEvents.GAME_READY);

    // Start main game scene
    this.scene.start("SnakeGameScene");
  }
}
