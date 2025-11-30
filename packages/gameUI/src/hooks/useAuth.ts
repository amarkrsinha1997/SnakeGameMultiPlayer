import { useState, useEffect, useCallback } from "react";
import { apiService, offlineStorage } from "../services";

interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  stats: {
    gamesPlayed: number;
    wins: number;
    losses: number;
    totalScore: number;
    highScore: number;
    eggsEaten: number;
    specialEggsEaten: number;
    kills: number;
    deaths: number;
  };
  isGuest?: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,
  });

  // Initialize auth from storage
  useEffect(() => {
    const initAuth = async () => {
      try {
        const stored = await offlineStorage.getAuth();

        if (stored?.token && stored?.user) {
          apiService.setToken(stored.token);

          // Verify token if online
          if (navigator.onLine) {
            const result = await apiService.verifyToken();
            if (!result.success) {
              await offlineStorage.clearAuth();
              setState({
                user: null,
                token: null,
                isAuthenticated: false,
                isLoading: false,
              });
              return;
            }
          }

          setState({
            user: stored.user as User,
            token: stored.token,
            isAuthenticated: true,
            isLoading: false,
          });
        } else {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
      } catch (error) {
        console.error("Auth init error:", error);
        setState((prev) => ({ ...prev, isLoading: false }));
      }
    };

    initAuth();
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await apiService.login({ username, password });

    if (result.success && result.data) {
      const { token, user } = result.data as { token: string; user: User };

      apiService.setToken(token);

      // Calculate expiry (7 days)
      const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;

      await offlineStorage.saveAuth({ token, user, expiresAt });

      setState({
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
      });

      return { success: true };
    }

    return { success: false, error: result.error };
  }, []);

  const register = useCallback(
    async (data: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
    }) => {
      const result = await apiService.register(data);

      if (result.success && result.data) {
        const { token, user } = result.data as { token: string; user: User };

        apiService.setToken(token);

        const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        await offlineStorage.saveAuth({ token, user, expiresAt });

        setState({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
        });

        return { success: true };
      }

      return { success: false, error: result.error };
    },
    []
  );

  const loginAsGuest = useCallback(async () => {
    const result = await apiService.loginAsGuest();

    if (result.success && result.data) {
      const { token, user } = result.data as { token: string; user: User };

      apiService.setToken(token);

      // Guest sessions expire in 24 hours
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
      await offlineStorage.saveAuth({
        token,
        user: { ...user, isGuest: true },
        expiresAt,
      });

      setState({
        user: { ...user, isGuest: true } as User,
        token,
        isAuthenticated: true,
        isLoading: false,
      });

      return { success: true };
    }

    return { success: false, error: result.error };
  }, []);

  const logout = useCallback(async () => {
    await apiService.logout();
    await offlineStorage.clearAuth();

    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
    });
  }, []);

  const refreshUser = useCallback(async () => {
    if (!state.token) return;

    const result = await apiService.verifyToken();
    if (result.success && result.data) {
      const { user } = result.data as { user: User };

      setState((prev) => ({
        ...prev,
        user,
      }));

      // Update storage
      await offlineStorage.saveAuth({
        token: state.token!,
        user,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      });
    }
  }, [state.token]);

  return {
    ...state,
    login,
    register,
    loginAsGuest,
    logout,
    refreshUser,
  };
}
