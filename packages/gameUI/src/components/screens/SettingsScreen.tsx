import { useState } from "react";
import { Button } from "../ui";
import type { Screen } from "../../App";
import styles from "./SettingsScreen.module.css";

interface SettingsScreenProps {
  navigateTo: (screen: Screen) => void;
  gameMode: "easy" | "medium" | "hard";
  collisionMode: "death" | "penalty";
  onSettingsChange: (settings: {
    gameMode: "easy" | "medium" | "hard";
    collisionMode: "death" | "penalty";
  }) => void;
}

export function SettingsScreen({
  navigateTo,
  gameMode,
  collisionMode,
  onSettingsChange,
}: SettingsScreenProps) {
  const [localGameMode, setLocalGameMode] = useState(gameMode);
  const [localCollisionMode, setLocalCollisionMode] = useState(collisionMode);

  const handleSave = () => {
    onSettingsChange({
      gameMode: localGameMode,
      collisionMode: localCollisionMode,
    });
    navigateTo("mainMenu");
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        {/* Header */}
        <div className={styles.header}>
          <Button variant="ghost" onClick={() => navigateTo("mainMenu")}>
            ← Back
          </Button>
          <h1>Settings</h1>
        </div>

        {/* Game Mode */}
        <div className={styles.section}>
          <h2>Difficulty</h2>
          <p className={styles.description}>Controls the snake speed</p>
          <div className={styles.options}>
            {(["easy", "medium", "hard"] as const).map((mode) => (
              <button
                key={mode}
                className={`${styles.option} ${
                  localGameMode === mode ? styles.active : ""
                }`}
                onClick={() => setLocalGameMode(mode)}
              >
                <span className={styles.optionIcon}>
                  {mode === "easy" ? "🐢" : mode === "medium" ? "🐇" : "🚀"}
                </span>
                <span className={styles.optionLabel}>{mode}</span>
                <span className={styles.optionDesc}>
                  {mode === "easy"
                    ? "Slow"
                    : mode === "medium"
                    ? "Normal"
                    : "Fast"}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Collision Mode */}
        <div className={styles.section}>
          <h2>Collision Mode</h2>
          <p className={styles.description}>
            What happens when you collide with another snake
          </p>
          <div className={styles.options}>
            <button
              className={`${styles.option} ${
                localCollisionMode === "death" ? styles.active : ""
              }`}
              onClick={() => setLocalCollisionMode("death")}
            >
              <span className={styles.optionIcon}>💀</span>
              <span className={styles.optionLabel}>Death</span>
              <span className={styles.optionDesc}>Instant elimination</span>
            </button>
            <button
              className={`${styles.option} ${
                localCollisionMode === "penalty" ? styles.active : ""
              }`}
              onClick={() => setLocalCollisionMode("penalty")}
            >
              <span className={styles.optionIcon}>📉</span>
              <span className={styles.optionLabel}>Penalty</span>
              <span className={styles.optionDesc}>Lose points & shrink</span>
            </button>
          </div>
        </div>

        {/* Egg Types Info */}
        <div className={styles.section}>
          <h2>Egg Types</h2>
          <div className={styles.eggGrid}>
            <div className={styles.eggItem}>
              <span style={{ color: "#ff6b6b" }}>●</span> Normal - Basic food
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#ffd93d" }}>●</span> Bonus - Extra points
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#6bcb77" }}>●</span> Speed Boost - Move
              faster
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#4d96ff" }}>●</span> Speed Slow - Easier
              control
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#9b59b6" }}>●</span> Growth - Grow 3
              segments
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#bdc3c7" }}>●</span> Ghost - Pass through
              snakes
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#00bcd4" }}>●</span> Shield - Survive one
              hit
            </div>
            <div className={styles.eggItem}>
              <span style={{ color: "#e91e63" }}>●</span> Magnet - Attract eggs
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className={styles.actions}>
          <Button size="lg" fullWidth onClick={handleSave}>
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
}
