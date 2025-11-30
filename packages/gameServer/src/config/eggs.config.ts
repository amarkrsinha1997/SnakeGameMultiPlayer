import { GameMode } from "./environment.js";

/**
 * Egg Types Configuration
 *
 * Eggs are the collectible items in the game.
 * Each egg type has different properties and spawn conditions.
 */

export enum EggType {
  // Normal egg - spawns after eating, basic points
  NORMAL = "normal",

  // Bonus egg - more points
  BONUS = "bonus",

  // Speed boost - temporarily increases snake speed
  SPEED_BOOST = "speed_boost",

  // Speed slow - temporarily decreases snake speed
  SPEED_SLOW = "speed_slow",

  // Growth egg - adds multiple segments
  GROWTH = "growth",

  // Shrink egg - removes segments but gives points
  SHRINK = "shrink",

  // Ghost egg - pass through other snakes temporarily
  GHOST = "ghost",

  // Magnet egg - attracts nearby eggs
  MAGNET = "magnet",

  // Shield egg - protects from one collision
  SHIELD = "shield",

  // Reverse egg - reverses controls temporarily (debuff)
  REVERSE = "reverse",
}

export interface EggConfig {
  type: EggType;
  points: number;
  growthAmount: number; // How many segments to add (can be negative)
  duration?: number; // Effect duration in ms (for temporary effects)
  spawnWeight: number; // Relative spawn probability (higher = more common)
  isSpecial: boolean; // Special eggs spawn randomly, normal eggs spawn after eating
  color: string; // Hex color for rendering
  description: string;
}

export const EGG_CONFIGS: Record<EggType, EggConfig> = {
  [EggType.NORMAL]: {
    type: EggType.NORMAL,
    points: 10,
    growthAmount: 1,
    spawnWeight: 100,
    isSpecial: false,
    color: "#ff6b6b",
    description: "Normal egg - basic food",
  },
  [EggType.BONUS]: {
    type: EggType.BONUS,
    points: 50,
    growthAmount: 1,
    spawnWeight: 15,
    isSpecial: true,
    color: "#ffd93d",
    description: "Bonus egg - extra points!",
  },
  [EggType.SPEED_BOOST]: {
    type: EggType.SPEED_BOOST,
    points: 20,
    growthAmount: 0,
    duration: 5000,
    spawnWeight: 10,
    isSpecial: true,
    color: "#6bcb77",
    description: "Speed boost - move faster!",
  },
  [EggType.SPEED_SLOW]: {
    type: EggType.SPEED_SLOW,
    points: 30,
    growthAmount: 0,
    duration: 5000,
    spawnWeight: 10,
    isSpecial: true,
    color: "#4d96ff",
    description: "Speed slow - easier control",
  },
  [EggType.GROWTH]: {
    type: EggType.GROWTH,
    points: 25,
    growthAmount: 3,
    spawnWeight: 8,
    isSpecial: true,
    color: "#9b59b6",
    description: "Growth egg - grow 3 segments!",
  },
  [EggType.SHRINK]: {
    type: EggType.SHRINK,
    points: 100,
    growthAmount: -2,
    spawnWeight: 5,
    isSpecial: true,
    color: "#e74c3c",
    description: "Shrink egg - shrink but get points",
  },
  [EggType.GHOST]: {
    type: EggType.GHOST,
    points: 15,
    growthAmount: 0,
    duration: 3000,
    spawnWeight: 5,
    isSpecial: true,
    color: "#bdc3c7",
    description: "Ghost mode - pass through snakes!",
  },
  [EggType.MAGNET]: {
    type: EggType.MAGNET,
    points: 20,
    growthAmount: 0,
    duration: 4000,
    spawnWeight: 5,
    isSpecial: true,
    color: "#e91e63",
    description: "Magnet - attract nearby eggs!",
  },
  [EggType.SHIELD]: {
    type: EggType.SHIELD,
    points: 10,
    growthAmount: 0,
    duration: 10000,
    spawnWeight: 3,
    isSpecial: true,
    color: "#00bcd4",
    description: "Shield - survive one collision!",
  },
  [EggType.REVERSE]: {
    type: EggType.REVERSE,
    points: 40,
    growthAmount: 1,
    duration: 5000,
    spawnWeight: 3,
    isSpecial: true,
    color: "#ff5722",
    description: "Reverse controls - challenge mode!",
  },
};

/**
 * Get spawn weights for special eggs based on game mode
 */
export function getSpawnWeights(gameMode: GameMode): Map<EggType, number> {
  const weights = new Map<EggType, number>();

  // Mode multipliers for special egg frequency
  const modeMultiplier = {
    easy: 1.5, // More special eggs in easy mode
    medium: 1.0,
    hard: 0.7, // Fewer special eggs in hard mode
  };

  const multiplier = modeMultiplier[gameMode];

  for (const [type, config] of Object.entries(EGG_CONFIGS)) {
    if (config.isSpecial) {
      weights.set(type as EggType, Math.floor(config.spawnWeight * multiplier));
    }
  }

  return weights;
}

/**
 * Select a random special egg type based on weights
 */
export function selectRandomSpecialEgg(gameMode: GameMode): EggType {
  const weights = getSpawnWeights(gameMode);
  let totalWeight = 0;

  for (const weight of weights.values()) {
    totalWeight += weight;
  }

  let random = Math.random() * totalWeight;

  for (const [type, weight] of weights.entries()) {
    random -= weight;
    if (random <= 0) {
      return type;
    }
  }

  return EggType.BONUS; // Default fallback
}

/**
 * Calculate special egg spawn interval based on game mode
 */
export function getSpecialEggSpawnInterval(gameMode: GameMode): {
  min: number;
  max: number;
} {
  const intervals = {
    easy: { min: 8000, max: 15000 },
    medium: { min: 10000, max: 20000 },
    hard: { min: 15000, max: 25000 },
  };

  return intervals[gameMode];
}
