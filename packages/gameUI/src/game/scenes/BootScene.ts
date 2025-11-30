import Phaser from "phaser";
import { EventBus, GameEvents } from "../EventBus";

/**
 * BootScene - Initial scene for basic game setup
 *
 * This scene runs first and sets up basic configurations
 * before loading assets.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: "BootScene" });
  }

  preload(): void {
    // Load minimal assets needed for preloader
    // In a real game, you'd load the loading bar graphics here
  }

  create(): void {
    // Set up global game settings
    this.scale.on("resize", this.resize, this);

    // Emit boot complete
    EventBus.emit(GameEvents.SCENE_READY, "BootScene");

    // Proceed to preloader
    this.scene.start("PreloaderScene");
  }

  private resize(gameSize: Phaser.Structs.Size): void {
    this.cameras.resize(gameSize.width, gameSize.height);
  }
}
