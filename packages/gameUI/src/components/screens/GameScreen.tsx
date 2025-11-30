import { useEffect, useRef, useCallback } from "react";
import Phaser from "phaser";
import { PhaserGame } from "../../game/PhaserGame";
import { useColyseus } from "../../hooks";
import { EventBus, GameEvents } from "../../game/EventBus";
import type { Screen, GameResult } from "../../App";
import styles from "./GameScreen.module.css";

interface GameScreenProps {
  navigateTo: (screen: Screen) => void;
  roomId: string | null;
  onGameOver: (result: GameResult) => void;
  gameMode: "easy" | "medium" | "hard";
  collisionMode: "death" | "penalty";
}

// Game State Type (matching Colyseus schema)
interface GameState {
  phase: string;
  countdown: number;
  gameTime: number;
  players: Map<string, unknown>;
  eggs: Map<string, unknown>;
  gridWidth: number;
  gridHeight: number;
}

export function GameScreen({
  navigateTo,
  roomId,
  onGameOver,
  gameMode,
  collisionMode,
}: GameScreenProps) {
  const phaserRef = useRef<Phaser.Game | null>(null);

  const handleStateChange = useCallback((state: GameState) => {
    // Send state to Phaser via EventBus
    EventBus.emit(GameEvents.STATE_UPDATE, state);
  }, []);

  const handleMessage = useCallback(
    (type: string, message: unknown) => {
      // Forward messages to Phaser
      EventBus.emit(`server-${type}`, message);

      // Handle game over
      if (type === "gameOver") {
        const data = message as GameResult & {
          leaderboard: Array<{
            sessionId: string;
            placement: number;
            score: number;
            kills: number;
            deaths: number;
          }>;
        };

        // Find our player in leaderboard
        const myPlayer = data.leaderboard?.[0]; // TODO: Get actual player from session

        if (myPlayer) {
          onGameOver({
            placement: myPlayer.placement,
            score: myPlayer.score,
            kills: myPlayer.kills,
            deaths: myPlayer.deaths,
            eggsEaten: 0, // TODO: Get from state
            specialEggsEaten: 0,
            gameMode,
            duration: data.duration,
            winnerId: data.winnerId,
            winnerName: data.winnerName,
          });
        }
      }
    },
    [onGameOver, gameMode]
  );

  const {
    room,
    state,
    isConnected,
    isConnecting,
    error,
    connect,
    send,
    disconnect,
  } = useColyseus<GameState>({
    roomName: "snake_game",
    options: { gameMode, collisionMode },
    onStateChange: handleStateChange,
    onMessage: handleMessage,
    onLeave: (code) => {
      console.log("Left room with code:", code);
      if (code !== 1000) {
        // Abnormal disconnect
        navigateTo("lobby");
      }
    },
  });

  // Connect on mount
  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, []);

  // Listen for input from Phaser
  useEffect(() => {
    const handleMove = (direction: string) => {
      send("move", direction);
    };

    const handleReady = () => {
      send("ready");
    };

    EventBus.on("player-move", handleMove);
    EventBus.on("player-ready", handleReady);

    return () => {
      EventBus.off("player-move", handleMove);
      EventBus.off("player-ready", handleReady);
    };
  }, [send]);

  // Handle leave
  const handleLeave = useCallback(async () => {
    await disconnect();
    navigateTo("lobby");
  }, [disconnect, navigateTo]);

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <h2>Connection Error</h2>
          <p>{error}</p>
          <button onClick={() => navigateTo("lobby")}>Back to Lobby</button>
        </div>
      </div>
    );
  }

  if (isConnecting) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Connecting to game...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Game HUD */}
      <div className={styles.hud}>
        <div className={styles.hudLeft}>
          <button className={styles.leaveButton} onClick={handleLeave}>
            ← Leave
          </button>
        </div>
        <div className={styles.hudCenter}>
          {state?.phase === "countdown" && (
            <div className={styles.countdown}>{state.countdown}</div>
          )}
          {state?.phase === "waiting" && (
            <div className={styles.waiting}>Waiting for players...</div>
          )}
        </div>
        <div className={styles.hudRight}>
          <span className={styles.gameMode}>{gameMode}</span>
          <span className={styles.collisionMode}>{collisionMode}</span>
        </div>
      </div>

      {/* Phaser Game Canvas */}
      <div className={styles.gameContainer}>
        <PhaserGame
          ref={phaserRef}
          config={{
            width: 800,
            height: 600,
            gameMode,
            collisionMode,
          }}
        />
      </div>

      {/* Ready Button Overlay */}
      {state?.phase === "waiting" && (
        <div className={styles.readyOverlay}>
          <button className={styles.readyButton} onClick={() => send("ready")}>
            Ready!
          </button>
        </div>
      )}
    </div>
  );
}
