import { Button } from "../ui";
import type { Screen } from "../../App";
import styles from "./ProfileScreen.module.css";

interface User {
  id: string;
  username: string;
  email: string;
}

interface ProfileScreenProps {
  navigateTo: (screen: Screen) => void;
  user: User | null;
  isAuthenticated: boolean;
}

export function ProfileScreen({
  navigateTo,
  user,
  isAuthenticated,
}: ProfileScreenProps) {
  if (!isAuthenticated || !user) {
    return (
      <div className={styles.container}>
        <div className={styles.content}>
          <div className={styles.header}>
            <Button variant="ghost" onClick={() => navigateTo("mainMenu")}>
              ← Back
            </Button>
            <h1>Profile</h1>
          </div>

          <div className={styles.notLoggedIn}>
            <p>Please log in to view your profile</p>
            <Button onClick={() => navigateTo("mainMenu")}>Back to Menu</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.header}>
          <Button variant="ghost" onClick={() => navigateTo("mainMenu")}>
            ← Back
          </Button>
          <h1>Profile</h1>
        </div>

        {/* User Info */}
        <div className={styles.section}>
          <div className={styles.avatar}>
            {user.username.charAt(0).toUpperCase()}
          </div>
          <h2 className={styles.username}>{user.username}</h2>
          <p className={styles.email}>{user.email}</p>
        </div>

        {/* Stats */}
        <div className={styles.section}>
          <h3>Statistics</h3>
          <div className={styles.statsGrid}>
            <div className={styles.stat}>
              <span className={styles.statValue}>0</span>
              <span className={styles.statLabel}>Games Played</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>0</span>
              <span className={styles.statLabel}>Wins</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>0</span>
              <span className={styles.statLabel}>High Score</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>0%</span>
              <span className={styles.statLabel}>Win Rate</span>
            </div>
          </div>
        </div>

        {/* Achievements */}
        <div className={styles.section}>
          <h3>Achievements</h3>
          <div className={styles.achievements}>
            <div className={styles.achievement}>
              <span className={styles.achievementIcon}>🎮</span>
              <span>First Game</span>
            </div>
            <div className={`${styles.achievement} ${styles.locked}`}>
              <span className={styles.achievementIcon}>🔒</span>
              <span>First Win</span>
            </div>
            <div className={`${styles.achievement} ${styles.locked}`}>
              <span className={styles.achievementIcon}>🔒</span>
              <span>100 Eggs Eaten</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
