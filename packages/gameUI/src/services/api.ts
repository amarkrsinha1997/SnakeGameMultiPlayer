import { offlineStorage } from "./offlineStorage";

/**
 * API Service
 *
 * Handles REST API calls to the game server
 */

const API_BASE_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:2567";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

class ApiService {
  private token: string | null = null;

  /**
   * Set the auth token
   */
  setToken(token: string | null): void {
    this.token = token;
  }

  /**
   * Get headers with auth token
   */
  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    return headers;
  }

  /**
   * Make API request
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...options.headers,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        return { success: false, error: data.error || "Request failed" };
      }

      return { success: true, data };
    } catch (error) {
      console.error("API request failed:", error);
      return { success: false, error: "Network error" };
    }
  }

  // ==================== Auth ====================

  async register(data: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<ApiResponse<{ token: string; user: object }>> {
    return this.request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async login(data: {
    username: string;
    password: string;
  }): Promise<ApiResponse<{ token: string; user: object }>> {
    return this.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async loginAsGuest(): Promise<ApiResponse<{ token: string; user: object }>> {
    return this.request("/api/auth/guest", {
      method: "POST",
    });
  }

  async verifyToken(): Promise<ApiResponse<{ user: object }>> {
    return this.request("/api/auth/verify", {
      method: "POST",
    });
  }

  async logout(): Promise<ApiResponse<void>> {
    const result = await this.request<void>("/api/auth/logout", {
      method: "POST",
    });
    this.token = null;
    await offlineStorage.clearAuth();
    return result;
  }

  // ==================== Leaderboard ====================

  async getLeaderboard(
    gameMode: string = "all",
    limit: number = 100
  ): Promise<
    ApiResponse<{
      leaderboard: Array<{ userId: string; username: string; score: number }>;
    }>
  > {
    // Try cache first if offline
    if (!navigator.onLine) {
      const cached = await offlineStorage.getCachedLeaderboard(gameMode);
      if (cached) {
        return { success: true, data: { leaderboard: cached } };
      }
    }

    const result = await this.request<{
      leaderboard: Array<{ userId: string; username: string; score: number }>;
    }>(`/api/leaderboard?gameMode=${gameMode}&limit=${limit}`);

    // Cache the result
    if (result.success && result.data) {
      await offlineStorage.cacheLeaderboard(gameMode, result.data.leaderboard);
    }

    return result;
  }

  async getUserRank(
    userId: string,
    gameMode: string = "all"
  ): Promise<ApiResponse<{ rank: number }>> {
    return this.request(`/api/leaderboard/rank/${userId}?gameMode=${gameMode}`);
  }

  // ==================== Rooms ====================

  async getActiveRooms(): Promise<ApiResponse<{ rooms: object[] }>> {
    return this.request("/api/rooms");
  }

  // ==================== User Stats ====================

  async getUserStats(userId: string): Promise<ApiResponse<{ stats: object }>> {
    return this.request(`/api/users/${userId}/stats`);
  }

  // ==================== Offline Sync ====================

  async syncOfflineScores(): Promise<void> {
    if (!navigator.onLine) return;

    const unsyncedScores = await offlineStorage.getUnsyncedScores();
    if (unsyncedScores.length === 0) return;

    // In a real implementation, you'd have an API endpoint for this
    // For now, we just mark them as synced
    const syncedIds: string[] = [];

    for (const score of unsyncedScores) {
      try {
        // TODO: Implement actual sync endpoint
        // await this.request('/api/scores/sync', {
        //   method: 'POST',
        //   body: JSON.stringify(score),
        // });
        syncedIds.push(score.id);
      } catch {
        // Continue with next score
      }
    }

    if (syncedIds.length > 0) {
      await offlineStorage.markScoresSynced(syncedIds);
    }
  }
}

export const apiService = new ApiService();
