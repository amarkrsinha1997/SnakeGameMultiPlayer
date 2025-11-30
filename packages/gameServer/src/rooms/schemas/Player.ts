import { Schema, type } from "@colyseus/schema";
import { Snake } from "./Snake.js";

/**
 * Player Schema
 * Represents a player in the game room
 */
export class Player extends Schema {
  @type("string") oderId: string = "";
  @type("string") oderId: string = "";
  @type("string") username: string = "";
  @type("string") displayName: string = "";
  @type(Snake) snake = new Snake();
  @type("int32") score: number = 0;
  @type("string") color: string = "#00ff00";
  @type("boolean") ready: boolean = false;
  @type("boolean") connected: boolean = true;
  @type("boolean") isGuest: boolean = false;

  // Stats for this game session
  @type("int16") eggsEaten: number = 0;
  @type("int16") specialEggsEaten: number = 0;
  @type("int16") kills: number = 0;
  @type("int16") deaths: number = 0;
  @type("int16") placement: number = 0;

  // Timestamps
  @type("number") joinedAt: number = 0;
  @type("number") lastActiveAt: number = 0;

  constructor() {
    super();
    this.joinedAt = Date.now();
    this.lastActiveAt = Date.now();
  }

  /**
   * Mark player as active (heartbeat)
   */
  markActive(): void {
    this.lastActiveAt = Date.now();
  }

  /**
   * Check if player is inactive (potential disconnect)
   */
  isInactive(timeoutMs: number = 10000): boolean {
    return Date.now() - this.lastActiveAt > timeoutMs;
  }

  /**
   * Add score
   */
  addScore(points: number): void {
    this.score += points;
    if (this.score < 0) this.score = 0;
  }

  /**
   * Subtract score (for penalties)
   */
  subtractScore(points: number): void {
    this.score = Math.max(0, this.score - points);
  }

  /**
   * Check if player is alive
   */
  isAlive(): boolean {
    return this.snake.alive;
  }

  /**
   * Get game session stats
   */
  getSessionStats(): {
    score: number;
    eggsEaten: number;
    specialEggsEaten: number;
    kills: number;
    deaths: number;
    finalLength: number;
    placement: number;
  } {
    return {
      score: this.score,
      eggsEaten: this.eggsEaten,
      specialEggsEaten: this.specialEggsEaten,
      kills: this.kills,
      deaths: this.deaths,
      finalLength: this.snake.getLength(),
      placement: this.placement,
    };
  }
}
