import { createServer } from "http";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import { Server, LobbyRoom } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { monitor } from "@colyseus/monitor";
import { RedisPresence } from "@colyseus/redis-presence";
import { RedisDriver } from "@colyseus/redis-driver";
import { config } from "./config/index.js";
import {
  redisService,
  databaseService,
  authService,
  syncService,
} from "./services/index.js";
import { SnakeRoom } from "./rooms/index.js";

async function main() {
  console.log("🐍 Starting Snake Game Server...");

  // Connect to Redis
  await redisService.connect();

  // Connect to MongoDB
  await databaseService.connect();

  // Start sync service
  syncService.start();

  // Create Express app
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Health check
  app.get("/health", (_req, res) => {
    res.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // ==================== Auth Routes ====================

  app.post("/api/auth/register", async (req, res) => {
    try {
      const { username, email, password, displayName } = req.body;

      if (!username || !email || !password) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      if (username.length < 3 || username.length > 20) {
        return res
          .status(400)
          .json({ error: "Username must be 3-20 characters" });
      }

      if (password.length < 6) {
        return res
          .status(400)
          .json({ error: "Password must be at least 6 characters" });
      }

      const result = await authService.register({
        username,
        email,
        password,
        displayName,
      });

      if (!result.success) {
        return res.status(400).json({ error: result.message });
      }

      res.json(result);
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: "Missing credentials" });
      }

      const result = await authService.login({ username, password });

      if (!result.success) {
        return res.status(401).json({ error: result.message });
      }

      res.json(result);
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/guest", async (_req, res) => {
    try {
      const result = await authService.createGuestSession();
      res.json(result);
    } catch (error) {
      console.error("Guest login error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/verify", async (req, res) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");

      if (!token) {
        return res.status(401).json({ error: "No token provided" });
      }

      const result = await authService.verifyToken(token);

      if (!result.success) {
        return res.status(401).json({ error: result.message });
      }

      res.json(result);
    } catch (error) {
      console.error("Token verification error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");

      if (token) {
        const result = await authService.verifyToken(token);
        if (result.success && result.user) {
          await authService.logout(result.user.id);
        }
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ==================== Leaderboard Routes ====================

  app.get("/api/leaderboard", async (req, res) => {
    try {
      const gameMode = (req.query.gameMode as string) || "all";
      const limit = Math.min(parseInt(req.query.limit as string) || 100, 100);

      // Try Redis first
      const redisLeaderboard = await redisService.getLeaderboard(
        gameMode,
        limit
      );

      if (redisLeaderboard.length > 0) {
        return res.json({ leaderboard: redisLeaderboard, source: "cache" });
      }

      // Fallback to MongoDB
      const dbLeaderboard = await databaseService.getTopPlayers(
        gameMode,
        limit
      );
      res.json({
        leaderboard: dbLeaderboard.map((e) => ({
          userId: e.userId,
          username: e.username,
          score: e.score,
        })),
        source: "database",
      });
    } catch (error) {
      console.error("Leaderboard error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/leaderboard/rank/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const gameMode = (req.query.gameMode as string) || "all";

      const rank =
        (await redisService.getUserRank(userId, gameMode)) ||
        (await databaseService.getPlayerRank(userId, gameMode));

      res.json({ rank });
    } catch (error) {
      console.error("Rank error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ==================== Room Routes ====================

  app.get("/api/rooms", async (_req, res) => {
    try {
      const rooms = await redisService.getActiveRooms();
      res.json({ rooms: Object.values(rooms) });
    } catch (error) {
      console.error("Rooms error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ==================== User Stats Routes ====================

  app.get("/api/users/:userId/stats", async (req, res) => {
    try {
      const { userId } = req.params;

      // Try Redis cache first
      const cached = await redisService.getCachedUser(userId);
      if (cached && "stats" in (cached as object)) {
        return res.json({ stats: (cached as any).stats, source: "cache" });
      }

      // Fallback to MongoDB
      const user = await databaseService.findUserById(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ stats: user.stats, source: "database" });
    } catch (error) {
      console.error("Stats error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ==================== Create HTTP Server ====================

  const httpServer = createServer(app);

  // ==================== Create Colyseus Server ====================

  const gameServer = new Server({
    transport: new WebSocketTransport({
      server: httpServer,
    }),
    presence: new RedisPresence(config.redisUri),
    driver: new RedisDriver(config.redisUri),
  });

  // Define rooms
  gameServer.define("snake_game", SnakeRoom);
  gameServer.define("lobby", LobbyRoom);

  // Colyseus monitor (development only)
  if (config.nodeEnv === "development") {
    app.use("/colyseus", monitor());
  }

  // ==================== Start Server ====================

  await gameServer.listen(config.port);

  console.log(`🚀 Server running on port ${config.port}`);
  console.log(`   Environment: ${config.nodeEnv}`);
  console.log(`   WebSocket: ws://localhost:${config.port}`);
  console.log(`   REST API: http://localhost:${config.port}/api`);
  if (config.nodeEnv === "development") {
    console.log(`   Monitor: http://localhost:${config.port}/colyseus`);
  }

  // ==================== Graceful Shutdown ====================

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received. Starting graceful shutdown...`);

    // Force sync all pending data
    await syncService.forceSyncAll();
    syncService.stop();

    // Close database connections
    await redisService.disconnect();
    await databaseService.disconnect();

    // Close game server
    await gameServer.gracefullyShutdown();

    console.log("Shutdown complete");
    process.exit(0);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
