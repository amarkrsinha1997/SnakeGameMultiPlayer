import { useState, useEffect } from "react";
import { Button } from "../ui";
import { api } from "../../services/api";
import type { Screen } from "../../App";
import styles from "./LeaderboardScreen.module.css";

interface LeaderboardEntry {
  rank: number;
  username: string;
  score: number;
  gamesPlayed: number;
  wins: number;
}

interface LeaderboardScreenProps {
  navigateTo: (screen: Screen) => void;
  isOffline: boolean;
}

export function LeaderboardScreen({
  navigateTo,
  isOffline,
}: LeaderboardScreenProps) {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "daily" | "weekly">("all");

  useEffect(() => {
    const fetchLeaderboard = async () => {
      if (isOffline) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const response = await api.get<{ leaderboard: LeaderboardEntry[] }>(
          "/api/leaderboard",
          {
            params: { limit: 100, period: filter },
          }
        );
        setLeaderboard(response.data.leaderboard || []);
      } catch (error) {
        console.error("Failed to fetch leaderboard:", error);
        // Use mock data for demo
        setLeaderboard([
          {
            rank: 1,
            username: "Champion",
            score: 5000,
            gamesPlayed: 100,
            wins: 45,
          },
          {
            rank: 2,
            username: "ProSnake",
            score: 4500,
            gamesPlayed: 80,
            wins: 35,
          },
          {
            rank: 3,
            username: "SlitheryKing",
            score: 4000,
            gamesPlayed: 90,
            wins: 30,
          },
          {
            rank: 4,
            username: "FastTail",
            score: 3500,
            gamesPlayed: 70,
            wins: 25,
          },
          {
            rank: 5,
            username: "EggHunter",
            score: 3000,
            gamesPlayed: 60,
            wins: 20,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchLeaderboard();
  }, [filter, isOffline]);

  const getMedalEmoji = (rank: number) => {
    switch (rank) {
      case 1:
        return "🥇";
      case 2:
        return "🥈";
      case 3:
        return "🥉";
      default:
        return null;
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.header}>
          <Button variant="ghost" onClick={() => navigateTo("mainMenu")}>
            ← Back
          </Button>
          <h1>Leaderboard</h1>
        </div>

        {/* Filter Tabs */}
        <div className={styles.tabs}>
          {(["all", "daily", "weekly"] as const).map((tab) => (
            <button
              key={tab}
              className={`${styles.tab} ${filter === tab ? styles.active : ""}`}
              onClick={() => setFilter(tab)}
            >
              {tab === "all"
                ? "All Time"
                : tab === "daily"
                ? "Today"
                : "This Week"}
            </button>
          ))}
        </div>

        {/* Offline Notice */}
        {isOffline && (
          <div className={styles.offline}>Leaderboard unavailable offline</div>
        )}

        {/* Loading */}
        {isLoading && !isOffline && (
          <div className={styles.loading}>
            <div className={styles.spinner}></div>
            <p>Loading leaderboard...</p>
          </div>
        )}

        {/* Leaderboard Table */}
        {!isLoading && !isOffline && (
          <div className={styles.table}>
            {/* Header */}
            <div className={styles.tableHeader}>
              <span className={styles.rank}>Rank</span>
              <span className={styles.name}>Player</span>
              <span className={styles.score}>Score</span>
              <span className={styles.stats}>Games</span>
              <span className={styles.stats}>Wins</span>
            </div>

            {/* Rows */}
            {leaderboard.length === 0 ? (
              <div className={styles.empty}>
                No players on the leaderboard yet
              </div>
            ) : (
              leaderboard.map((entry) => (
                <div
                  key={entry.rank}
                  className={`${styles.row} ${
                    entry.rank <= 3 ? styles.topThree : ""
                  }`}
                >
                  <span className={styles.rank}>
                    {getMedalEmoji(entry.rank) || entry.rank}
                  </span>
                  <span className={styles.name}>{entry.username}</span>
                  <span className={styles.score}>
                    {entry.score.toLocaleString()}
                  </span>
                  <span className={styles.stats}>{entry.gamesPlayed}</span>
                  <span className={styles.stats}>{entry.wins}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
