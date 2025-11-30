import Phaser from "phaser";
import { EventBus, GameEvents } from "../EventBus";

// Types for state updates from Colyseus
interface SnakeSegment {
  x: number;
  y: number;
}

interface PlayerState {
  id: string;
  name: string;
  score: number;
  isAlive: boolean;
  snake: {
    headX: number;
    headY: number;
    direction: string;
    segments: SnakeSegment[];
    color: number;
  };
  effects: string[];
}

interface EggState {
  id: string;
  x: number;
  y: number;
  type: string;
}

// Egg type to texture mapping
const EGG_TEXTURES: Record<string, string> = {
  normal: "eggNormal",
  bonus: "eggBonus",
  speed_boost: "eggSpeedBoost",
  speed_slow: "eggSpeedSlow",
  growth: "eggGrowth",
  ghost: "eggGhost",
  shield: "eggShield",
  magnet: "eggMagnet",
};

/**
 * SnakeGameScene - Main game scene
 *
 * This scene handles the multiplayer snake game rendering.
 * It receives state updates from Colyseus via the EventBus
 * and renders the game accordingly.
 */
export class SnakeGameScene extends Phaser.Scene {
  private gridSize = 20;
  private gridWidth = 40;
  private gridHeight = 30;

  // Game objects
  private snakes: Map<string, Phaser.GameObjects.Group> = new Map();
  private eggs: Map<string, Phaser.GameObjects.Sprite> = new Map();
  private gridTiles!: Phaser.GameObjects.TileSprite;

  // Local player ID
  private localPlayerId: string | null = null;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private lastDirection: string = "right";
  private inputLocked: boolean = false;

  constructor() {
    super({ key: "SnakeGameScene" });
  }

  create(): void {
    this.setupGrid();
    this.setupInput();
    this.setupEventListeners();

    EventBus.emit(GameEvents.SCENE_READY, "SnakeGameScene");
    EventBus.emit(GameEvents.GAME_STARTED);
  }

  private setupGrid(): void {
    const { width, height } = this.cameras.main;

    // Create grid background
    this.gridTiles = this.add.tileSprite(0, 0, width, height, "gridTile");
    this.gridTiles.setOrigin(0, 0);
  }

  private setupInput(): void {
    if (!this.input.keyboard) return;

    // Arrow keys
    this.cursors = this.input.keyboard.createCursorKeys();

    // WASD keys
    this.wasd = {
      W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    // Touch/swipe support for mobile
    this.setupTouchInput();
  }

  private setupTouchInput(): void {
    let startX = 0;
    let startY = 0;

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      startX = pointer.x;
      startY = pointer.y;
    });

    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      const dx = pointer.x - startX;
      const dy = pointer.y - startY;
      const minSwipe = 30;

      if (Math.abs(dx) > Math.abs(dy)) {
        if (Math.abs(dx) > minSwipe) {
          this.sendDirection(dx > 0 ? "right" : "left");
        }
      } else {
        if (Math.abs(dy) > minSwipe) {
          this.sendDirection(dy > 0 ? "down" : "up");
        }
      }
    });
  }

  private setupEventListeners(): void {
    // Listen for state updates from Colyseus (via React)
    EventBus.on(GameEvents.STATE_UPDATE, this.handleStateUpdate, this);
    EventBus.on(GameEvents.PLAYERS_UPDATE, this.handlePlayersUpdate, this);
    EventBus.on(GameEvents.EGGS_UPDATE, this.handleEggsUpdate, this);

    // Listen for player ID assignment
    EventBus.on("player-id", (id: string) => {
      this.localPlayerId = id;
    });
  }

  private handleStateUpdate(state: {
    players: PlayerState[];
    eggs: EggState[];
  }): void {
    this.handlePlayersUpdate(state.players);
    this.handleEggsUpdate(state.eggs);
  }

  private handlePlayersUpdate(players: PlayerState[]): void {
    const currentPlayerIds = new Set<string>();

    players.forEach((player) => {
      currentPlayerIds.add(player.id);

      if (player.isAlive) {
        this.updateSnake(player);
      } else {
        this.removeSnake(player.id);
      }
    });

    // Remove snakes that are no longer in the game
    this.snakes.forEach((_, playerId) => {
      if (!currentPlayerIds.has(playerId)) {
        this.removeSnake(playerId);
      }
    });
  }

  private handleEggsUpdate(eggs: EggState[]): void {
    const currentEggIds = new Set<string>();

    eggs.forEach((egg) => {
      currentEggIds.add(egg.id);
      this.updateEgg(egg);
    });

    // Remove eggs that are no longer in the game
    this.eggs.forEach((_, eggId) => {
      if (!currentEggIds.has(eggId)) {
        this.removeEgg(eggId);
      }
    });
  }

  private updateSnake(player: PlayerState): void {
    let snakeGroup = this.snakes.get(player.id);

    if (!snakeGroup) {
      snakeGroup = this.add.group();
      this.snakes.set(player.id, snakeGroup);
    }

    const isLocalPlayer = player.id === this.localPlayerId;
    const headTexture = isLocalPlayer ? "snakeHead" : "enemySnakeHead";
    const bodyTexture = isLocalPlayer ? "snakeBody" : "enemySnakeBody";

    // Clear existing sprites
    snakeGroup.clear(true, true);

    // Create head
    const headX = player.snake.headX * this.gridSize + this.gridSize / 2;
    const headY = player.snake.headY * this.gridSize + this.gridSize / 2;
    const head = this.add.sprite(headX, headY, headTexture);
    head.setDepth(10);

    // Rotate head based on direction
    const rotations: Record<string, number> = {
      up: -90,
      down: 90,
      left: 180,
      right: 0,
    };
    head.setAngle(rotations[player.snake.direction] || 0);
    snakeGroup.add(head);

    // Create body segments
    player.snake.segments.forEach((segment, index) => {
      if (index === 0) return; // Skip head position

      const segX = segment.x * this.gridSize + this.gridSize / 2;
      const segY = segment.y * this.gridSize + this.gridSize / 2;
      const bodySprite = this.add.sprite(segX, segY, bodyTexture);
      bodySprite.setDepth(5);
      bodySprite.setAlpha(1 - index * 0.02); // Fade tail
      snakeGroup.add(bodySprite);
    });

    // Add effects visualization
    if (player.effects.includes("shield")) {
      const shield = this.add.sprite(headX, headY, "shieldEffect");
      shield.setDepth(15);
      snakeGroup.add(shield);
    }

    // Add name label for other players
    if (!isLocalPlayer) {
      const nameLabel = this.add.text(headX, headY - 20, player.name, {
        fontSize: "12px",
        color: "#ffffff",
        backgroundColor: "#000000aa",
        padding: { x: 4, y: 2 },
      });
      nameLabel.setOrigin(0.5);
      nameLabel.setDepth(20);
      snakeGroup.add(nameLabel);
    }
  }

  private removeSnake(playerId: string): void {
    const snakeGroup = this.snakes.get(playerId);
    if (snakeGroup) {
      snakeGroup.destroy(true);
      this.snakes.delete(playerId);
    }
  }

  private updateEgg(egg: EggState): void {
    let eggSprite = this.eggs.get(egg.id);
    const texture = EGG_TEXTURES[egg.type] || "eggNormal";

    if (!eggSprite) {
      const x = egg.x * this.gridSize + this.gridSize / 2;
      const y = egg.y * this.gridSize + this.gridSize / 2;
      eggSprite = this.add.sprite(x, y, texture);
      eggSprite.setDepth(3);

      // Add floating animation
      this.tweens.add({
        targets: eggSprite,
        y: y - 3,
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

      // Special eggs get extra effects
      if (egg.type !== "normal") {
        this.tweens.add({
          targets: eggSprite,
          scale: 1.2,
          duration: 300,
          yoyo: true,
          repeat: -1,
        });
      }

      this.eggs.set(egg.id, eggSprite);
    } else {
      // Update position if needed
      const x = egg.x * this.gridSize + this.gridSize / 2;
      const y = egg.y * this.gridSize + this.gridSize / 2;
      eggSprite.setPosition(x, y);
      eggSprite.setTexture(texture);
    }
  }

  private removeEgg(eggId: string): void {
    const eggSprite = this.eggs.get(eggId);
    if (eggSprite) {
      // Eat animation
      this.tweens.add({
        targets: eggSprite,
        scale: 0,
        alpha: 0,
        duration: 150,
        onComplete: () => {
          eggSprite.destroy();
        },
      });
      this.eggs.delete(eggId);
    }
  }

  private sendDirection(direction: string): void {
    // Prevent reversing direction
    const opposites: Record<string, string> = {
      up: "down",
      down: "up",
      left: "right",
      right: "left",
    };

    if (this.inputLocked || direction === opposites[this.lastDirection]) {
      return;
    }

    this.lastDirection = direction;
    this.inputLocked = true;

    // Emit direction change to be sent to server
    EventBus.emit(GameEvents.INPUT_DIRECTION, direction);

    // Unlock input after short delay (prevents sending multiple inputs per tick)
    this.time.delayedCall(50, () => {
      this.inputLocked = false;
    });
  }

  update(): void {
    // Handle keyboard input
    if (this.cursors.up.isDown || this.wasd.W.isDown) {
      this.sendDirection("up");
    } else if (this.cursors.down.isDown || this.wasd.S.isDown) {
      this.sendDirection("down");
    } else if (this.cursors.left.isDown || this.wasd.A.isDown) {
      this.sendDirection("left");
    } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
      this.sendDirection("right");
    }
  }

  shutdown(): void {
    // Cleanup event listeners
    EventBus.off(GameEvents.STATE_UPDATE, this.handleStateUpdate, this);
    EventBus.off(GameEvents.PLAYERS_UPDATE, this.handlePlayersUpdate, this);
    EventBus.off(GameEvents.EGGS_UPDATE, this.handleEggsUpdate, this);
    EventBus.off("player-id");

    // Clear game objects
    this.snakes.forEach((group) => group.destroy(true));
    this.snakes.clear();
    this.eggs.forEach((sprite) => sprite.destroy());
    this.eggs.clear();
  }
}
