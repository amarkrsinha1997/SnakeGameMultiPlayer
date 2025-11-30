import { openDB, DBSchema, IDBPDatabase } from "idb";

/**
 * IndexedDB Schema
 */
interface SnakeGameDB extends DBSchema {
  // Store offline scores for syncing
  offlineScores: {
    key: string;
    value: {
      id: string;
      score: number;
      gameMode: string;
      timestamp: number;
      synced: boolean;
    };
    indexes: { "by-synced": boolean };
  };

  // Store user settings
  settings: {
    key: string;
    value: {
      key: string;
      value: unknown;
      updatedAt: number;
    };
  };

  // Store auth tokens
  auth: {
    key: string;
    value: {
      key: string;
      token?: string;
      user?: {
        id: string;
        username: string;
        displayName: string;
        email: string;
        stats: Record<string, number>;
      };
      expiresAt?: number;
    };
  };

  // Store cached leaderboard
  leaderboard: {
    key: string;
    value: {
      gameMode: string;
      entries: Array<{
        userId: string;
        username: string;
        score: number;
      }>;
      cachedAt: number;
    };
  };

  // Store game history
  gameHistory: {
    key: string;
    value: {
      id: string;
      gameMode: string;
      collisionMode: string;
      score: number;
      placement: number;
      kills: number;
      deaths: number;
      eggsEaten: number;
      specialEggsEaten: number;
      duration: number;
      playedAt: number;
    };
    indexes: { "by-date": number };
  };
}

const DB_NAME = "snake-game-db";
const DB_VERSION = 1;

class OfflineStorage {
  private db: IDBPDatabase<SnakeGameDB> | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize the database
   */
  async init(): Promise<void> {
    if (this.db) return;

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.initDB();
    return this.initPromise;
  }

  private async initDB(): Promise<void> {
    this.db = await openDB<SnakeGameDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Offline scores store
        if (!db.objectStoreNames.contains("offlineScores")) {
          const scoresStore = db.createObjectStore("offlineScores", {
            keyPath: "id",
          });
          scoresStore.createIndex("by-synced", "synced");
        }

        // Settings store
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }

        // Auth store
        if (!db.objectStoreNames.contains("auth")) {
          db.createObjectStore("auth", { keyPath: "key" });
        }

        // Leaderboard cache store
        if (!db.objectStoreNames.contains("leaderboard")) {
          db.createObjectStore("leaderboard", { keyPath: "gameMode" });
        }

        // Game history store
        if (!db.objectStoreNames.contains("gameHistory")) {
          const historyStore = db.createObjectStore("gameHistory", {
            keyPath: "id",
          });
          historyStore.createIndex("by-date", "playedAt");
        }
      },
    });
  }

  // ==================== Offline Scores ====================

  async saveOfflineScore(data: {
    score: number;
    gameMode: string;
  }): Promise<void> {
    await this.init();
    await this.db!.put("offlineScores", {
      id: `score_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...data,
      timestamp: Date.now(),
      synced: false,
    });
  }

  async getUnsyncedScores(): Promise<SnakeGameDB["offlineScores"]["value"][]> {
    await this.init();
    return this.db!.getAllFromIndex("offlineScores", "by-synced", false);
  }

  async markScoresSynced(ids: string[]): Promise<void> {
    await this.init();
    const tx = this.db!.transaction("offlineScores", "readwrite");

    for (const id of ids) {
      const score = await tx.store.get(id);
      if (score) {
        score.synced = true;
        await tx.store.put(score);
      }
    }

    await tx.done;
  }

  async clearSyncedScores(): Promise<void> {
    await this.init();
    const synced = await this.db!.getAllFromIndex(
      "offlineScores",
      "by-synced",
      true
    );
    const tx = this.db!.transaction("offlineScores", "readwrite");

    for (const score of synced) {
      await tx.store.delete(score.id);
    }

    await tx.done;
  }

  // ==================== Settings ====================

  async getSetting<T>(key: string): Promise<T | null> {
    await this.init();
    const setting = await this.db!.get("settings", key);
    return setting?.value as T | null;
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    await this.init();
    await this.db!.put("settings", {
      key,
      value,
      updatedAt: Date.now(),
    });
  }

  async getAllSettings(): Promise<Record<string, unknown>> {
    await this.init();
    const settings = await this.db!.getAll("settings");
    return settings.reduce((acc, s) => ({ ...acc, [s.key]: s.value }), {});
  }

  // ==================== Auth ====================

  async saveAuth(data: {
    token: string;
    user: SnakeGameDB["auth"]["value"]["user"];
    expiresAt: number;
  }): Promise<void> {
    await this.init();
    await this.db!.put("auth", {
      key: "current",
      ...data,
    });
  }

  async getAuth(): Promise<{
    token?: string;
    user?: SnakeGameDB["auth"]["value"]["user"];
    expiresAt?: number;
  } | null> {
    await this.init();
    const auth = await this.db!.get("auth", "current");

    if (!auth?.token || !auth?.expiresAt) return null;

    // Check if expired
    if (Date.now() > auth.expiresAt) {
      await this.clearAuth();
      return null;
    }

    return auth;
  }

  async clearAuth(): Promise<void> {
    await this.init();
    await this.db!.delete("auth", "current");
  }

  // ==================== Leaderboard Cache ====================

  async cacheLeaderboard(
    gameMode: string,
    entries: Array<{ userId: string; username: string; score: number }>
  ): Promise<void> {
    await this.init();
    await this.db!.put("leaderboard", {
      gameMode,
      entries,
      cachedAt: Date.now(),
    });
  }

  async getCachedLeaderboard(
    gameMode: string,
    maxAge: number = 3600000
  ): Promise<Array<{
    userId: string;
    username: string;
    score: number;
  }> | null> {
    await this.init();
    const cached = await this.db!.get("leaderboard", gameMode);

    if (!cached) return null;

    // Check if cache is still valid
    if (Date.now() - cached.cachedAt > maxAge) {
      return null;
    }

    return cached.entries;
  }

  // ==================== Game History ====================

  async saveGameToHistory(
    data: Omit<SnakeGameDB["gameHistory"]["value"], "id">
  ): Promise<void> {
    await this.init();
    await this.db!.put("gameHistory", {
      id: `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...data,
    });
  }

  async getGameHistory(
    limit: number = 20
  ): Promise<SnakeGameDB["gameHistory"]["value"][]> {
    await this.init();
    const all = await this.db!.getAllFromIndex("gameHistory", "by-date");
    return all.sort((a, b) => b.playedAt - a.playedAt).slice(0, limit);
  }

  // ==================== Clear All Data ====================

  async clearAll(): Promise<void> {
    await this.init();

    const tx = this.db!.transaction(
      ["offlineScores", "settings", "auth", "leaderboard", "gameHistory"],
      "readwrite"
    );

    await Promise.all([
      tx.objectStore("offlineScores").clear(),
      tx.objectStore("settings").clear(),
      tx.objectStore("auth").clear(),
      tx.objectStore("leaderboard").clear(),
      tx.objectStore("gameHistory").clear(),
    ]);

    await tx.done;
  }
}

export const offlineStorage = new OfflineStorage();
