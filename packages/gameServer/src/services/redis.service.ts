import Redis from "ioredis";
import { config } from "../config/index.js";

/**
 * Redis Service
 *
 * Handles all Redis operations for caching, session management,
 * and real-time data storage. Uses Redis extensively for read/write
 * operations before syncing to MongoDB.
 */

class RedisService {
  private client: Redis | null = null;
  private subscriber: Redis | null = null;

  async connect(): Promise<void> {
    this.client = new Redis(config.redisUri, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.subscriber = this.client.duplicate();

    this.client.on("connect", () => {
      console.log("✅ Redis connected");
    });

    this.client.on("error", (err) => {
      console.error("❌ Redis error:", err);
    });

    await this.client.ping();
  }

  getClient(): Redis {
    if (!this.client) {
      throw new Error("Redis not connected");
    }
    return this.client;
  }

  // ==================== Session Management ====================

  async setSession(userId: string, sessionData: object): Promise<void> {
    const key = `session:${userId}`;
    await this.client!.setex(
      key,
      config.redis.sessionTtl,
      JSON.stringify(sessionData)
    );
  }

  async getSession(userId: string): Promise<object | null> {
    const key = `session:${userId}`;
    const data = await this.client!.get(key);
    return data ? JSON.parse(data) : null;
  }

  async deleteSession(userId: string): Promise<void> {
    const key = `session:${userId}`;
    await this.client!.del(key);
  }

  async extendSession(userId: string): Promise<void> {
    const key = `session:${userId}`;
    await this.client!.expire(key, config.redis.sessionTtl);
  }

  // ==================== User Cache ====================

  async cacheUser(userId: string, userData: object): Promise<void> {
    const key = `user:${userId}`;
    await this.client!.setex(
      key,
      config.redis.sessionTtl,
      JSON.stringify(userData)
    );
  }

  async getCachedUser(userId: string): Promise<object | null> {
    const key = `user:${userId}`;
    const data = await this.client!.get(key);
    return data ? JSON.parse(data) : null;
  }

  async invalidateUserCache(userId: string): Promise<void> {
    const key = `user:${userId}`;
    await this.client!.del(key);
  }

  // ==================== Leaderboard ====================

  async updateLeaderboard(
    userId: string,
    score: number,
    gameMode: string = "all"
  ): Promise<void> {
    const key = `leaderboard:${gameMode}`;
    await this.client!.zadd(key, score, userId);
    await this.client!.expire(key, config.redis.leaderboardTtl);
  }

  async getLeaderboard(
    gameMode: string = "all",
    limit: number = 100
  ): Promise<{ userId: string; score: number }[]> {
    const key = `leaderboard:${gameMode}`;
    const results = await this.client!.zrevrange(
      key,
      0,
      limit - 1,
      "WITHSCORES"
    );

    const leaderboard: { userId: string; score: number }[] = [];
    for (let i = 0; i < results.length; i += 2) {
      leaderboard.push({
        oderId: results[i],
        score: parseInt(results[i + 1], 10),
      });
    }
    return leaderboard;
  }

  async getUserRank(
    userId: string,
    gameMode: string = "all"
  ): Promise<number | null> {
    const key = `leaderboard:${gameMode}`;
    const rank = await this.client!.zrevrank(key, oderId);
    return rank !== null ? rank + 1 : null;
  }

  // ==================== Game State (for persistence) ====================

  async saveGameState(roomId: string, state: object): Promise<void> {
    const key = `game:${roomId}`;
    await this.client!.setex(
      key,
      config.redis.gameStateTtl,
      JSON.stringify(state)
    );
  }

  async getGameState(roomId: string): Promise<object | null> {
    const key = `game:${roomId}`;
    const data = await this.client!.get(key);
    return data ? JSON.parse(data) : null;
  }

  async deleteGameState(roomId: string): Promise<void> {
    const key = `game:${roomId}`;
    await this.client!.del(key);
  }

  // ==================== Player Stats (in-memory during game) ====================

  async updatePlayerStats(userId: string, stats: object): Promise<void> {
    const key = `stats:${userId}`;
    await this.client!.hmset(key, stats as Record<string, string>);
    await this.client!.expire(key, config.redis.sessionTtl);
  }

  async getPlayerStats(userId: string): Promise<Record<string, string> | null> {
    const key = `stats:${userId}`;
    const stats = await this.client!.hgetall(key);
    return Object.keys(stats).length > 0 ? stats : null;
  }

  async incrementPlayerStat(
    userId: string,
    field: string,
    amount: number = 1
  ): Promise<number> {
    const key = `stats:${userId}`;
    return await this.client!.hincrby(key, field, amount);
  }

  // ==================== Pending Sync Queue ====================

  async queueForSync(type: string, data: object): Promise<void> {
    const key = `sync:queue:${type}`;
    await this.client!.rpush(
      key,
      JSON.stringify({
        ...data,
        queuedAt: Date.now(),
      })
    );
  }

  async getQueuedItems(type: string, count: number = 100): Promise<object[]> {
    const key = `sync:queue:${type}`;
    const items = await this.client!.lrange(key, 0, count - 1);
    return items.map((item) => JSON.parse(item));
  }

  async removeQueuedItems(type: string, count: number): Promise<void> {
    const key = `sync:queue:${type}`;
    await this.client!.ltrim(key, count, -1);
  }

  // ==================== Rate Limiting ====================

  async checkRateLimit(
    identifier: string,
    limit: number,
    windowSeconds: number
  ): Promise<boolean> {
    const key = `ratelimit:${identifier}`;
    const current = await this.client!.incr(key);

    if (current === 1) {
      await this.client!.expire(key, windowSeconds);
    }

    return current <= limit;
  }

  // ==================== Room Tracking ====================

  async trackActiveRoom(roomId: string, roomData: object): Promise<void> {
    const key = `rooms:active`;
    await this.client!.hset(key, roomId, JSON.stringify(roomData));
  }

  async getActiveRooms(): Promise<Record<string, object>> {
    const key = `rooms:active`;
    const rooms = await this.client!.hgetall(key);
    const result: Record<string, object> = {};

    for (const [roomId, data] of Object.entries(rooms)) {
      result[roomId] = JSON.parse(data);
    }

    return result;
  }

  async removeActiveRoom(roomId: string): Promise<void> {
    const key = `rooms:active`;
    await this.client!.hdel(key, roomId);
  }

  // ==================== Pub/Sub for real-time events ====================

  async publish(channel: string, message: object): Promise<void> {
    await this.client!.publish(channel, JSON.stringify(message));
  }

  async subscribe(
    channel: string,
    callback: (message: object) => void
  ): Promise<void> {
    await this.subscriber!.subscribe(channel);
    this.subscriber!.on("message", (ch, message) => {
      if (ch === channel) {
        callback(JSON.parse(message));
      }
    });
  }

  // ==================== Cleanup ====================

  async disconnect(): Promise<void> {
    if (this.subscriber) {
      await this.subscriber.quit();
    }
    if (this.client) {
      await this.client.quit();
    }
    console.log("Redis disconnected");
  }
}

export const redisService = new RedisService();
