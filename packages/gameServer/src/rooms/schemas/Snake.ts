import { Schema, ArraySchema, type } from "@colyseus/schema";
import { SnakeSegment } from "./Position.js";

/**
 * Active Effect Schema
 * Represents a temporary effect on the snake
 */
export class ActiveEffect extends Schema {
  @type("string") type: string = "";
  @type("number") expiresAt: number = 0;
  @type("number") startedAt: number = 0;

  constructor(type: string = "", duration: number = 0) {
    super();
    this.type = type;
    this.startedAt = Date.now();
    this.expiresAt = this.startedAt + duration;
  }

  isExpired(): boolean {
    return Date.now() >= this.expiresAt;
  }

  getRemainingTime(): number {
    return Math.max(0, this.expiresAt - Date.now());
  }
}

/**
 * Snake Schema
 * Represents a player's snake in the game
 */
export class Snake extends Schema {
  @type([SnakeSegment]) segments = new ArraySchema<SnakeSegment>();
  @type("string") direction: string = "right";
  @type("string") nextDirection: string = "right"; // Buffered input
  @type("number") speed: number = 150; // ms between moves
  @type("boolean") alive: boolean = true;
  @type("number") lastMoveTime: number = 0;
  @type([ActiveEffect]) activeEffects = new ArraySchema<ActiveEffect>();
  @type("boolean") hasShield: boolean = false;
  @type("boolean") isGhost: boolean = false;
  @type("boolean") hasMagnet: boolean = false;
  @type("boolean") isReversed: boolean = false;

  constructor() {
    super();
    this.lastMoveTime = Date.now();
  }

  /**
   * Get the head position
   */
  getHead(): SnakeSegment | undefined {
    return this.segments[0];
  }

  /**
   * Get the tail position
   */
  getTail(): SnakeSegment | undefined {
    return this.segments[this.segments.length - 1];
  }

  /**
   * Get snake length
   */
  getLength(): number {
    return this.segments.length;
  }

  /**
   * Add an active effect
   */
  addEffect(type: string, duration: number): void {
    // Remove existing effect of same type
    this.removeEffect(type);

    const effect = new ActiveEffect(type, duration);
    this.activeEffects.push(effect);

    // Apply effect flags
    switch (type) {
      case "ghost":
        this.isGhost = true;
        break;
      case "shield":
        this.hasShield = true;
        break;
      case "magnet":
        this.hasMagnet = true;
        break;
      case "reverse":
        this.isReversed = true;
        break;
    }
  }

  /**
   * Remove an active effect
   */
  removeEffect(type: string): void {
    const index = this.activeEffects.findIndex((e) => e.type === type);
    if (index !== -1) {
      this.activeEffects.splice(index, 1);
    }

    // Remove effect flags
    switch (type) {
      case "ghost":
        this.isGhost = false;
        break;
      case "shield":
        this.hasShield = false;
        break;
      case "magnet":
        this.hasMagnet = false;
        break;
      case "reverse":
        this.isReversed = false;
        break;
    }
  }

  /**
   * Check and remove expired effects
   */
  updateEffects(): void {
    const expiredEffects: string[] = [];

    for (const effect of this.activeEffects) {
      if (effect.isExpired()) {
        expiredEffects.push(effect.type);
      }
    }

    for (const type of expiredEffects) {
      this.removeEffect(type);
    }
  }

  /**
   * Check if snake has a specific effect
   */
  hasEffect(type: string): boolean {
    return this.activeEffects.some((e) => e.type === type && !e.isExpired());
  }

  /**
   * Get current speed modifier
   */
  getSpeedModifier(): number {
    if (this.hasEffect("speed_boost")) {
      return 0.6; // 40% faster
    }
    if (this.hasEffect("speed_slow")) {
      return 1.4; // 40% slower
    }
    return 1.0;
  }

  /**
   * Check if a position collides with this snake's body (excluding head)
   */
  collidesWithBody(x: number, y: number, excludeHead: boolean = true): boolean {
    const startIndex = excludeHead ? 1 : 0;
    for (let i = startIndex; i < this.segments.length; i++) {
      if (this.segments[i].x === x && this.segments[i].y === y) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check if a position collides with any part of this snake
   */
  collidesWithAny(x: number, y: number): boolean {
    return this.segments.some((seg) => seg.x === x && seg.y === y);
  }
}
