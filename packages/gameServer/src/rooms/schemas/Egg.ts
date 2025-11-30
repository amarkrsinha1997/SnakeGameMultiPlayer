import { Schema, type } from "@colyseus/schema";
import { EggType, EGG_CONFIGS } from "../../config/eggs.config.js";

/**
 * Egg Schema
 * Represents a collectible egg/food item in the game
 */
export class Egg extends Schema {
  @type("string") id: string = "";
  @type("int16") x: number = 0;
  @type("int16") y: number = 0;
  @type("string") eggType: string = EggType.NORMAL;
  @type("int16") points: number = 10;
  @type("int8") growthAmount: number = 1;
  @type("number") duration: number = 0; // Effect duration in ms
  @type("string") color: string = "#ff6b6b";
  @type("boolean") isSpecial: boolean = false;
  @type("number") spawnedAt: number = 0;
  @type("number") expiresAt: number = 0; // 0 = never expires

  constructor(
    id: string = "",
    x: number = 0,
    y: number = 0,
    eggType: EggType = EggType.NORMAL
  ) {
    super();
    this.id = id;
    this.x = x;
    this.y = y;
    this.eggType = eggType;
    this.spawnedAt = Date.now();

    // Apply config
    const config = EGG_CONFIGS[eggType];
    if (config) {
      this.points = config.points;
      this.growthAmount = config.growthAmount;
      this.duration = config.duration || 0;
      this.color = config.color;
      this.isSpecial = config.isSpecial;

      // Special eggs expire after a while
      if (config.isSpecial) {
        this.expiresAt = this.spawnedAt + 15000; // 15 seconds
      }
    }
  }

  /**
   * Check if the egg has expired
   */
  isExpired(): boolean {
    if (this.expiresAt === 0) return false;
    return Date.now() >= this.expiresAt;
  }

  /**
   * Get remaining time before expiration
   */
  getRemainingTime(): number {
    if (this.expiresAt === 0) return Infinity;
    return Math.max(0, this.expiresAt - Date.now());
  }

  /**
   * Check if this egg matches a position
   */
  isAt(x: number, y: number): boolean {
    return this.x === x && this.y === y;
  }

  /**
   * Calculate distance to a position (for magnet effect)
   */
  distanceTo(x: number, y: number): number {
    return Math.abs(this.x - x) + Math.abs(this.y - y);
  }

  /**
   * Get egg config
   */
  getConfig() {
    return EGG_CONFIGS[this.eggType as EggType];
  }

  /**
   * Check if this egg has an effect (temporary buff/debuff)
   */
  hasEffect(): boolean {
    return this.duration > 0;
  }

  /**
   * Get effect type if this egg has one
   */
  getEffectType(): string | null {
    if (!this.hasEffect()) return null;

    switch (this.eggType) {
      case EggType.SPEED_BOOST:
        return "speed_boost";
      case EggType.SPEED_SLOW:
        return "speed_slow";
      case EggType.GHOST:
        return "ghost";
      case EggType.MAGNET:
        return "magnet";
      case EggType.SHIELD:
        return "shield";
      case EggType.REVERSE:
        return "reverse";
      default:
        return null;
    }
  }
}

/**
 * Factory function to create eggs
 */
export function createEgg(
  x: number,
  y: number,
  eggType: EggType = EggType.NORMAL
): Egg {
  const id = `egg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  return new Egg(id, x, y, eggType);
}
