import { forwardRef, useEffect, useLayoutEffect, useRef } from "react";
import Phaser from "phaser";
import { EventBus, GameEvents } from "./EventBus";
import { BootScene } from "./scenes/BootScene";
import { PreloaderScene } from "./scenes/PreloaderScene";
import { SnakeGameScene } from "./scenes/SnakeGameScene";

export interface GameConfig {
  width: number;
  height: number;
  gameMode: "easy" | "medium" | "hard";
  collisionMode: "death" | "penalty";
}

interface PhaserGameProps {
  config?: Partial<GameConfig>;
  onGameReady?: (game: Phaser.Game) => void;
}

export const PhaserGame = forwardRef<Phaser.Game, PhaserGameProps>(
  function PhaserGame({ config, onGameReady }, ref) {
    const gameRef = useRef<Phaser.Game | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
      if (gameRef.current || !containerRef.current) {
        return;
      }

      const gameConfig: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: config?.width || 800,
        height: config?.height || 600,
        backgroundColor: "#1a1a2e",
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        physics: {
          default: "arcade",
          arcade: {
            debug: false,
          },
        },
        scene: [BootScene, PreloaderScene, SnakeGameScene],
        pixelArt: true,
        roundPixels: true,
      };

      const game = new Phaser.Game(gameConfig);
      gameRef.current = game;

      // Store game config in registry for scenes to access
      game.registry.set("gameMode", config?.gameMode || "medium");
      game.registry.set("collisionMode", config?.collisionMode || "death");

      // Set ref
      if (typeof ref === "function") {
        ref(game);
      } else if (ref) {
        ref.current = game;
      }

      // Notify when game is ready
      EventBus.once(GameEvents.GAME_READY, () => {
        onGameReady?.(game);
      });

      return () => {
        if (gameRef.current) {
          gameRef.current.destroy(true);
          gameRef.current = null;
        }
      };
    }, [ref, config, onGameReady]);

    // Update config when props change
    useEffect(() => {
      if (gameRef.current) {
        gameRef.current.registry.set("gameMode", config?.gameMode || "medium");
        gameRef.current.registry.set(
          "collisionMode",
          config?.collisionMode || "death"
        );
      }
    }, [config?.gameMode, config?.collisionMode]);

    return <div ref={containerRef} id="phaser-game-container" />;
  }
);
