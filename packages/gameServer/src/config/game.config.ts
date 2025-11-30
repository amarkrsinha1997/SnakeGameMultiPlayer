import { config, CollisionMode } from "./environment.js";

/**
 * Game Configuration
 *
 * Centralized game settings and balance values
 */

export interface GameSettings {
  // Grid
  gridWidth: number;
  gridHeight: number;

  // Players
  maxPlayers: number;
  minPlayersToStart: number;

  // Snake
  initialSnakeLength: number;
  minSnakeLength: number;

  // Timing
  countdownSeconds: number;
  gameDurationSeconds: number | null; // null = no time limit

  // Collision
  collisionMode: CollisionMode;
  collisionPenaltyPoints: number;
  collisionPenaltySize: number;

  // Eggs
  initialFoodCount: number;
  maxFoodCount: number;
  specialEggChance: number; // Percentage chance (0-100) for spawned egg to be special
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  gridWidth: config.grid.width,
  gridHeight: config.grid.height,
  maxPlayers: config.maxPlayersPerRoom,
  minPlayersToStart: 2,
  initialSnakeLength: 3,
  minSnakeLength: 2,
  countdownSeconds: 3,
  gameDurationSeconds: null, // No time limit by default
  collisionMode: config.collisionMode,
  collisionPenaltyPoints: config.collisionPenaltyPoints,
  collisionPenaltySize: config.collisionPenaltySize,
  initialFoodCount: 5,
  maxFoodCount: 10,
  specialEggChance: 10,
};

/**
 * Player Colors
 */
export const PLAYER_COLORS = [
  "#00ff00", // Green
  "#ff0000", // Red
  "#0000ff", // Blue
  "#ffff00", // Yellow
  "#ff00ff", // Magenta
  "#00ffff", // Cyan
  "#ff8800", // Orange
  "#8800ff", // Purple
];

/**
 * Direction mappings
 */
export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;

export const OPPOSITE_DIRECTIONS: Record<string, string> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export type Direction = keyof typeof DIRECTIONS;
