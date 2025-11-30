import { redisService } from "./redis.service.js";
import { databaseService } from "./database.service.js";

/**
 * Sync Service
 *
 * Handles synchronization of data from Redis cache to MongoDB.
 * Runs periodically to persist game data and statistics.
 */

interface SyncItem {
  type: string;
  data: object;
  queuedAt: number;
}

class SyncService {
  private syncInterval: NodeJS.Timeout | null = null;
  private readonly SYNC_INTERVAL_MS = 30000; // 30 seconds
  private readonly BATCH_SIZE = 100;

  /**
   * Start the sync service
   */
  start(): void {
    console.log("📦 Starting sync service...");

    this.syncInterval = setInterval(() => {
      this.runSync();
    }, this.SYNC_INTERVAL_MS);

    // Run initial sync
    this.runSync();
  }

  /**
   * Stop the sync service
   */
  stop(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    console.log("📦 Sync service stopped");
  }

  /**
   * Run synchronization for all queued items
   */
  async runSync(): Promise<void> {
    try {
      await this.syncUserStats();
      await this.syncGameStats();
      await this.syncLeaderboard();
    } catch (error) {
      console.error("Sync error:", error);
    }
  }

  /**
   * Sync user statistics from Redis to MongoDB
   */
  private async syncUserStats(): Promise<void> {
    const items = (await redisService.getQueuedItems(
      "userStats",
      this.BATCH_SIZE
    )) as SyncItem[];

    if (items.length === 0) return;

    let synced = 0;
    for (const item of items) {
      try {
        const { userId, stats } = item.data as {
          userId: string;
          stats: object;
        };
        await databaseService.updateUserStats(userId, stats);
        synced++;
      } catch (error) {
        console.error("Failed to sync user stats:", error);
      }
    }

    if (synced > 0) {
      await redisService.removeQueuedItems("userStats", synced);
      console.log(`📦 Synced ${synced} user stats to MongoDB`);
    }
  }

  /**
   * Sync game statistics from Redis to MongoDB
   */
  private async syncGameStats(): Promise<void> {
    const items = (await redisService.getQueuedItems(
      "gameStats",
      this.BATCH_SIZE
    )) as SyncItem[];

    if (items.length === 0) return;

    let synced = 0;
    for (const item of items) {
      try {
        await databaseService.saveGameStats(item.data as any);
        synced++;
      } catch (error) {
        console.error("Failed to sync game stats:", error);
      }
    }

    if (synced > 0) {
      await redisService.removeQueuedItems("gameStats", synced);
      console.log(`📦 Synced ${synced} game stats to MongoDB`);
    }
  }

  /**
   * Sync leaderboard from Redis to MongoDB
   */
  private async syncLeaderboard(): Promise<void> {
    const items = (await redisService.getQueuedItems(
      "leaderboard",
      this.BATCH_SIZE
    )) as SyncItem[];

    if (items.length === 0) return;

    let synced = 0;
    for (const item of items) {
      try {
        const entry = item.data as {
          userId: string;
          username: string;
          score: number;
          gameMode: string;
        };
        await databaseService.updateLeaderboard(entry);
        synced++;
      } catch (error) {
        console.error("Failed to sync leaderboard:", error);
      }
    }

    if (synced > 0) {
      await redisService.removeQueuedItems("leaderboard", synced);
      console.log(`📦 Synced ${synced} leaderboard entries to MongoDB`);
    }
  }

  /**
   * Force sync all pending items (used during shutdown)
   */
  async forceSyncAll(): Promise<void> {
    console.log("📦 Force syncing all pending items...");

    let hasMore = true;
    while (hasMore) {
      const userStats = await redisService.getQueuedItems(
        "userStats",
        this.BATCH_SIZE
      );
      const gameStats = await redisService.getQueuedItems(
        "gameStats",
        this.BATCH_SIZE
      );
      const leaderboard = await redisService.getQueuedItems(
        "leaderboard",
        this.BATCH_SIZE
      );

      if (
        userStats.length === 0 &&
        gameStats.length === 0 &&
        leaderboard.length === 0
      ) {
        hasMore = false;
      } else {
        await this.runSync();
      }
    }

    console.log("📦 Force sync completed");
  }

  /**
   * Queue user stats for sync
   */
  async queueUserStats(userId: string, stats: object): Promise<void> {
    await redisService.queueForSync("userStats", { userId, stats });
  }

  /**
   * Queue game stats for sync
   */
  async queueGameStats(gameStats: object): Promise<void> {
    await redisService.queueForSync("gameStats", gameStats);
  }

  /**
   * Queue leaderboard entry for sync
   */
  async queueLeaderboardEntry(entry: {
    userId: string;
    username: string;
    score: number;
    gameMode: string;
  }): Promise<void> {
    await redisService.queueForSync("leaderboard", entry);
  }
}

export const syncService = new SyncService();
