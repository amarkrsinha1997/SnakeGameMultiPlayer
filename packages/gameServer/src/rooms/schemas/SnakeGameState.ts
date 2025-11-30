import { Schema, MapSchema, type } from "@colyseus/schema";
import { Player } from "./Player.js";
import { Egg } from "./Egg.js";
import { GameMode, CollisionMode } from "../../config/environment.js";

/**
 * Game Phase
 */
export enum GamePhase {
  WAITING = "waiting",
  COUNTDOWN = "countdown",
  PLAYING = "playing",
  ENDED = "ended",
}

/**
 * Game Room State Schema
 * Main state object synchronized across all clients
 */
export class SnakeGameState extends Schema {
  // Players in the room
  @type({ map: Player }) players = new MapSchema<Player>();

  // Eggs on the grid
  @type({ map: Egg }) eggs = new MapSchema<Egg>();

  // Grid dimensions
  @type("int16") gridWidth: number = 40;
  @type("int16") gridHeight: number = 30;

  // Game phase
  @type("string") phase: string = GamePhase.WAITING;

  // Countdown timer (seconds)
  @type("int8") countdown: number = 3;

  // Game time (ms since game started)
  @type("number") gameTime: number = 0;

  // Game mode (affects speed)
  @type("string") gameMode: string = "medium";

  // Collision mode
  @type("string") collisionMode: string = "death";

  // Penalty settings
  @type("int16") collisionPenaltyPoints: number = 10;
  @type("int8") collisionPenaltySize: number = 3;

  // Room settings
  @type("int8") maxPlayers: number = 4;
  @type("int8") minPlayersToStart: number = 2;

  // Room metadata
  @type("string") roomId: string = "";
  @type("string") roomName: string = "";
  @type("number") createdAt: number = 0;
  @type("number") startedAt: number = 0;
  @type("number") endedAt: number = 0;

  // Winner
  @type("string") winnerId: string = "";
  @type("string") winnerName: string = "";

  constructor() {
    super();
    this.createdAt = Date.now();
  }

  // ==================== Player Helpers ====================

  getPlayerCount(): number {
    return this.players.size;
  }

  getAlivePlayers(): Player[] {
    return Array.from(this.players.values()).filter((p) => p.snake.alive);
  }

  getAlivePlayerCount(): number {
    return this.getAlivePlayers().length;
  }

  getPlayerBySessionId(sessionId: string): Player | undefined {
    return this.players.get(sessionId);
  }

  getPlayerByUserId(userId: string): Player | undefined {
    return Array.from(this.players.values()).find((p) => p.userId === userId);
  }

  areAllPlayersReady(): boolean {
    if (this.players.size < this.minPlayersToStart) return false;
    return Array.from(this.players.values()).every((p) => p.ready);
  }

  // ==================== Egg Helpers ====================

  getEggCount(): number {
    return this.eggs.size;
  }

  getEggAt(x: number, y: number): Egg | undefined {
    return Array.from(this.eggs.values()).find((e) => e.x === x && e.y === y);
  }

  getSpecialEggs(): Egg[] {
    return Array.from(this.eggs.values()).filter((e) => e.isSpecial);
  }

  getNormalEggs(): Egg[] {
    return Array.from(this.eggs.values()).filter((e) => !e.isSpecial);
  }

  // ==================== Grid Helpers ====================

  isPositionOccupied(x: number, y: number): boolean {
    // Check eggs
    if (this.getEggAt(x, y)) return true;

    // Check all snake positions
    for (const player of this.players.values()) {
      if (player.snake.collidesWithAny(x, y)) return true;
    }

    return false;
  }

  isPositionInBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.gridWidth && y >= 0 && y < this.gridHeight;
  }

  getRandomEmptyPosition(): { x: number; y: number } | null {
    const maxAttempts = 100;

    for (let i = 0; i < maxAttempts; i++) {
      const x = Math.floor(Math.random() * this.gridWidth);
      const y = Math.floor(Math.random() * this.gridHeight);

      if (!this.isPositionOccupied(x, y)) {
        return { x, y };
      }
    }

    return null;
  }

  // ==================== Game Phase Helpers ====================

  isWaiting(): boolean {
    return this.phase === GamePhase.WAITING;
  }

  isCountingDown(): boolean {
    return this.phase === GamePhase.COUNTDOWN;
  }

  isPlaying(): boolean {
    return this.phase === GamePhase.PLAYING;
  }

  isEnded(): boolean {
    return this.phase === GamePhase.ENDED;
  }

  setPhase(phase: GamePhase): void {
    this.phase = phase;

    if (phase === GamePhase.PLAYING) {
      this.startedAt = Date.now();
    } else if (phase === GamePhase.ENDED) {
      this.endedAt = Date.now();
    }
  }

  // ==================== Mode Helpers ====================

  getGameMode(): GameMode {
    return this.gameMode as GameMode;
  }

  getCollisionMode(): CollisionMode {
    return this.collisionMode as CollisionMode;
  }

  setGameMode(mode: GameMode): void {
    this.gameMode = mode;
  }

  setCollisionMode(mode: CollisionMode): void {
    this.collisionMode = mode;
  }

  // ==================== Stats Helpers ====================

  getGameDuration(): number {
    if (this.startedAt === 0) return 0;
    const endTime = this.endedAt > 0 ? this.endedAt : Date.now();
    return endTime - this.startedAt;
  }

  getLeaderboard(): Player[] {
    return Array.from(this.players.values()).sort((a, b) => b.score - a.score);
  }
}
