import { useState, useCallback } from "react";
import { MainMenuScreen } from "./components/screens/MainMenuScreen";
import { LobbyScreen } from "./components/screens/LobbyScreen";
import { GameScreen } from "./components/screens/GameScreen";
import { GameOverScreen } from "./components/screens/GameOverScreen";
import { SettingsScreen } from "./components/screens/SettingsScreen";
import { ProfileScreen } from "./components/screens/ProfileScreen";
import { LeaderboardScreen } from "./components/screens/LeaderboardScreen";
import { PWAInstallPrompt } from "./components/ui/PWAInstallPrompt";
import { useAuth } from "./hooks/useAuth";
import { useOfflineStatus } from "./hooks/useOfflineStatus";

/**
 * Screen Types for navigation
 */
export type Screen =
  | "mainMenu"
  | "lobby"
  | "game"
  | "gameOver"
  | "settings"
  | "profile"
  | "leaderboard";

/**
 * Screen Props Interface
 */
export interface ScreenProps {
  navigateTo: (screen: Screen) => void;
}

/**
 * Game Result Data
 */
export interface GameResult {
  placement: number;
  score: number;
  kills: number;
  deaths: number;
  eggsEaten: number;
  specialEggsEaten: number;
  gameMode: string;
  duration: number;
  winnerId?: string;
  winnerName?: string;
}

function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>("mainMenu");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [gameMode, setGameMode] = useState<"easy" | "medium" | "hard">(
    "medium"
  );
  const [collisionMode, setCollisionMode] = useState<"death" | "penalty">(
    "death"
  );

  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const isOffline = useOfflineStatus();

  const navigateTo = useCallback((screen: Screen) => {
    setCurrentScreen(screen);
  }, []);

  const handleJoinRoom = useCallback(
    (id: string) => {
      setRoomId(id);
      navigateTo("game");
    },
    [navigateTo]
  );

  const handleGameOver = useCallback(
    (result: GameResult) => {
      setGameResult(result);
      navigateTo("gameOver");
    },
    [navigateTo]
  );

  const handlePlayAgain = useCallback(() => {
    setGameResult(null);
    navigateTo("lobby");
  }, [navigateTo]);

  const handleBackToMenu = useCallback(() => {
    setRoomId(null);
    setGameResult(null);
    navigateTo("mainMenu");
  }, [navigateTo]);

  const handleSettingsChange = useCallback(
    (settings: {
      gameMode: "easy" | "medium" | "hard";
      collisionMode: "death" | "penalty";
    }) => {
      setGameMode(settings.gameMode);
      setCollisionMode(settings.collisionMode);
    },
    []
  );

  // Render current screen
  const renderScreen = () => {
    switch (currentScreen) {
      case "mainMenu":
        return (
          <MainMenuScreen
            navigateTo={navigateTo}
            isAuthenticated={isAuthenticated}
            user={user}
            isOffline={isOffline}
          />
        );

      case "lobby":
        return (
          <LobbyScreen
            navigateTo={navigateTo}
            onJoinRoom={handleJoinRoom}
            gameMode={gameMode}
            collisionMode={collisionMode}
            isOffline={isOffline}
          />
        );

      case "game":
        return (
          <GameScreen
            navigateTo={navigateTo}
            roomId={roomId}
            onGameOver={handleGameOver}
            gameMode={gameMode}
            collisionMode={collisionMode}
          />
        );

      case "gameOver":
        return (
          <GameOverScreen
            navigateTo={navigateTo}
            result={gameResult}
            onPlayAgain={handlePlayAgain}
            onBackToMenu={handleBackToMenu}
          />
        );

      case "settings":
        return (
          <SettingsScreen
            navigateTo={navigateTo}
            gameMode={gameMode}
            collisionMode={collisionMode}
            onSettingsChange={handleSettingsChange}
          />
        );

      case "profile":
        return (
          <ProfileScreen
            navigateTo={navigateTo}
            user={user}
            isAuthenticated={isAuthenticated}
          />
        );

      case "leaderboard":
        return (
          <LeaderboardScreen navigateTo={navigateTo} isOffline={isOffline} />
        );

      default:
        return <MainMenuScreen navigateTo={navigateTo} />;
    }
  };

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center">
        <div className="text-xl animate-pulse">Loading...</div>
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      {renderScreen()}

      {/* Offline indicator */}
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 bg-warning text-bg-primary text-center py-2 text-sm font-semibold">
          You're offline. Some features may be limited.
        </div>
      )}

      {/* PWA Install Prompt */}
      <PWAInstallPrompt />
    </div>
  );
}

export default App;
