import { Button } from "../ui";
import type { Screen } from "../../App";
import styles from "./MainMenuScreen.module.css";

interface User {
  id: string;
  username: string;
  email?: string;
  displayName?: string;
  isGuest?: boolean;
}

interface MainMenuScreenProps {
  navigateTo: (screen: Screen) => void;
  isAuthenticated?: boolean;
  user?: User | null;
  isOffline?: boolean;
}

export function MainMenuScreen({
  navigateTo,
  isAuthenticated = false,
  user = null,
  isOffline = false,
}: MainMenuScreenProps) {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        {/* Logo/Title */}
        <div className={styles.header}>
          <h1 className={styles.title}>
            <span className={styles.snake}>🐍</span>
            Snake Game
          </h1>
          <p className={styles.subtitle}>Multiplayer</p>
        </div>

        {/* User Info */}
        {isAuthenticated && user && (
          <div className={styles.userInfo}>
            <span className={styles.greeting}>
              Welcome, <strong>{user.displayName || user.username}</strong>
              {user.isGuest && <span className={styles.guestBadge}>Guest</span>}
            </span>
          </div>
        )}

        {/* Main Menu Buttons */}
        <div className={styles.menu}>
          <Button
            size="lg"
            fullWidth
            onClick={() => navigateTo("lobby")}
            disabled={isOffline}
          >
            {isOffline ? "🔌 Offline - Cannot Play" : "🎮 Play Now"}
          </Button>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => navigateTo("leaderboard")}
          >
            🏆 Leaderboard
          </Button>

          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => navigateTo("settings")}
          >
            ⚙️ Settings
          </Button>

          {isAuthenticated ? (
            <Button
              variant="ghost"
              size="lg"
              fullWidth
              onClick={() => navigateTo("profile")}
            >
              👤 Profile
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="lg"
              fullWidth
              onClick={() => navigateTo("profile")}
            >
              🔑 Login / Register
            </Button>
          )}
        </div>

        {/* Version Info */}
        <div className={styles.footer}>
          <p>v0.1.0</p>
          {isOffline && <p className={styles.offlineText}>📴 Offline Mode</p>}
        </div>
      </div>

      {/* Background Animation */}
      <div className={styles.background}>
        <div className={styles.grid}></div>
      </div>
    </div>
  );
}
