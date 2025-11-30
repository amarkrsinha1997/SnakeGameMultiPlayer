import { Button } from "../ui";
import { offlineStorage } from "../../services";
import type { Screen, GameResult } from "../../App";
import styles from "./GameOverScreen.module.css";

interface GameOverScreenProps {
  navigateTo: (screen: Screen) => void;
  result: GameResult | null;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export function GameOverScreen({
  result,
  onPlayAgain,
  onBackToMenu,
}: GameOverScreenProps) {
  const isWinner = result?.placement === 1;

  // Save to history
  if (result) {
    offlineStorage.saveGameToHistory({
      gameMode: result.gameMode,
      collisionMode: "death", // TODO: Get from result
      score: result.score,
      placement: result.placement,
      kills: result.kills,
      deaths: result.deaths,
      eggsEaten: result.eggsEaten,
      specialEggsEaten: result.specialEggsEaten,
      duration: result.duration,
      playedAt: Date.now(),
    });
  }

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        {/* Result Header */}
        <div className={styles.header}>
          {isWinner ? (
            <>
              <div className={styles.trophy}>🏆</div>
              <h1 className={styles.title}>Victory!</h1>
            </>
          ) : (
            <>
              <div className={styles.emoji}>💀</div>
              <h1 className={styles.title}>Game Over</h1>
            </>
          )}

          {result && (
            <div className={styles.placement}>#{result.placement} Place</div>
          )}
        </div>

        {/* Stats */}
        {result && (
          <div className={styles.stats}>
            <div className={styles.statRow}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{result.score}</span>
                <span className={styles.statLabel}>Score</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>{result.kills}</span>
                <span className={styles.statLabel}>Kills</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>{result.deaths}</span>
                <span className={styles.statLabel}>Deaths</span>
              </div>
            </div>

            <div className={styles.statRow}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{result.eggsEaten}</span>
                <span className={styles.statLabel}>Eggs Eaten</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>
                  {result.specialEggsEaten}
                </span>
                <span className={styles.statLabel}>Special Eggs</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>
                  {Math.floor(result.duration / 1000)}s
                </span>
                <span className={styles.statLabel}>Duration</span>
              </div>
            </div>
          </div>
        )}

        {/* Winner Info */}
        {result?.winnerName && !isWinner && (
          <div className={styles.winner}>
            Winner: <strong>{result.winnerName}</strong>
          </div>
        )}

        {/* Actions */}
        <div className={styles.actions}>
          <Button size="lg" onClick={onPlayAgain}>
            🔄 Play Again
          </Button>
          <Button variant="secondary" size="lg" onClick={onBackToMenu}>
            🏠 Main Menu
          </Button>
        </div>
      </div>

      {/* Confetti Animation for Winner */}
      {isWinner && <div className={styles.confetti}></div>}
    </div>
  );
}
