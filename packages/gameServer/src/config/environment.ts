import dotenv from "dotenv";
dotenv.config();

export const config = {
  // Server
  nodeEnv: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "2567", 10),

  // Redis
  redisUri: process.env.REDIS_URI || "redis://localhost:6379",

  // MongoDB
  mongodbUri: process.env.MONGODB_URI || "mongodb://localhost:27017/snakegame",

  // JWT
  jwtSecret: process.env.JWT_SECRET || "your-super-secret-jwt-key",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",

  // Game Settings
  maxPlayersPerRoom: parseInt(process.env.MAX_PLAYERS_PER_ROOM || "4", 10),
  gameTickRate: parseInt(process.env.GAME_TICK_RATE || "100", 10),

  // Collision Settings
  collisionMode: (process.env.COLLISION_MODE || "death") as "death" | "penalty",
  collisionPenaltyPoints: parseInt(
    process.env.COLLISION_PENALTY_POINTS || "10",
    10
  ),
  collisionPenaltySize: parseInt(process.env.COLLISION_PENALTY_SIZE || "3", 10),

  // Speed Settings (ms between moves)
  speed: {
    easy: parseInt(process.env.SPEED_EASY || "200", 10),
    medium: parseInt(process.env.SPEED_MEDIUM || "150", 10),
    hard: parseInt(process.env.SPEED_HARD || "100", 10),
  },

  // Redis Cache TTL (seconds)
  redis: {
    sessionTtl: parseInt(process.env.REDIS_SESSION_TTL || "86400", 10),
    leaderboardTtl: parseInt(process.env.REDIS_LEADERBOARD_TTL || "3600", 10),
    gameStateTtl: parseInt(process.env.REDIS_GAME_STATE_TTL || "300", 10),
  },

  // Grid Settings
  grid: {
    width: 40,
    height: 30,
  },
};

export type GameMode = "easy" | "medium" | "hard";
export type CollisionMode = "death" | "penalty";
