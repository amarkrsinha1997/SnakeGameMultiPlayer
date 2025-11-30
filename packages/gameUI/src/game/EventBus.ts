import Phaser from "phaser";

/**
 * EventBus for communication between React and Phaser
 *
 * Used to emit and listen for events across the game boundary.
 * This enables React components to react to game events and
 * send commands to the Phaser game.
 */
export const EventBus = new Phaser.Events.EventEmitter();

// Event Types
export const GameEvents = {
  // Game lifecycle
  GAME_READY: "game-ready",
  GAME_STARTED: "game-started",
  GAME_PAUSED: "game-paused",
  GAME_RESUMED: "game-resumed",
  GAME_OVER: "game-over",

  // Player events
  PLAYER_SPAWNED: "player-spawned",
  PLAYER_DIED: "player-died",
  PLAYER_SCORE_CHANGED: "player-score-changed",

  // Snake events
  SNAKE_MOVED: "snake-moved",
  SNAKE_ATE_EGG: "snake-ate-egg",
  SNAKE_COLLISION: "snake-collision",
  SNAKE_EFFECT_APPLIED: "snake-effect-applied",
  SNAKE_EFFECT_REMOVED: "snake-effect-removed",

  // Input events (React -> Phaser)
  INPUT_DIRECTION: "input-direction",

  // State sync events
  STATE_UPDATE: "state-update",
  PLAYERS_UPDATE: "players-update",
  EGGS_UPDATE: "eggs-update",

  // Scene events
  SCENE_READY: "scene-ready",
  SCENE_CHANGE: "scene-change",
} as const;

export type GameEventType = (typeof GameEvents)[keyof typeof GameEvents];
