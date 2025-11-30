import { useState, useEffect } from "react";
import { Button } from "../ui";
import { colyseusService } from "../../services";
import type { Screen } from "../../App";
import styles from "./LobbyScreen.module.css";

interface LobbyScreenProps {
  navigateTo: (screen: Screen) => void;
  onJoinRoom: (roomId: string) => void;
  gameMode: "easy" | "medium" | "hard";
  collisionMode: "death" | "penalty";
  isOffline?: boolean;
}

interface RoomInfo {
  roomId: string;
  clients: number;
  maxClients: number;
  metadata?: {
    gameMode?: string;
    phase?: string;
  };
}

export function LobbyScreen({
  navigateTo,
  onJoinRoom,
  gameMode,
  collisionMode,
  isOffline = false,
}: LobbyScreenProps) {
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch available rooms
  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const availableRooms = await colyseusService.getAvailableRooms(
          "snake_game"
        );
        setRooms(availableRooms as RoomInfo[]);
        setError(null);
      } catch (err) {
        setError("Failed to fetch rooms");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchRooms();
    const interval = setInterval(fetchRooms, 5000);

    return () => clearInterval(interval);
  }, []);

  // Quick Play - Join or create a room
  const handleQuickPlay = async () => {
    if (isJoining) return;

    setIsJoining(true);
    setError(null);

    try {
      const room = await colyseusService.joinOrCreate("snake_game", {
        gameMode,
        collisionMode,
      });
      onJoinRoom(room.roomId);
    } catch (err) {
      setError("Failed to join game");
      console.error(err);
    } finally {
      setIsJoining(false);
    }
  };

  // Join specific room
  const handleJoinRoom = async (roomId: string) => {
    if (isJoining) return;

    setIsJoining(true);
    setError(null);

    try {
      const room = await colyseusService.joinById(roomId);
      onJoinRoom(room.roomId);
    } catch (err) {
      setError("Failed to join room");
      console.error(err);
    } finally {
      setIsJoining(false);
    }
  };

  // Create new room
  const handleCreateRoom = async () => {
    if (isJoining) return;

    setIsJoining(true);
    setError(null);

    try {
      const room = await colyseusService.create("snake_game", {
        gameMode,
        collisionMode,
      });
      onJoinRoom(room.roomId);
    } catch (err) {
      setError("Failed to create room");
      console.error(err);
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        {/* Header */}
        <div className={styles.header}>
          <Button variant="ghost" onClick={() => navigateTo("mainMenu")}>
            ← Back
          </Button>
          <h1>Game Lobby</h1>
          <div className={styles.settings}>
            <span className={styles.badge}>{gameMode}</span>
            <span className={styles.badge}>{collisionMode}</span>
          </div>
        </div>

        {/* Error Message */}
        {error && <div className={styles.error}>{error}</div>}

        {/* Quick Actions */}
        <div className={styles.quickActions}>
          <Button
            size="lg"
            onClick={handleQuickPlay}
            isLoading={isJoining}
            disabled={isOffline}
          >
            🎮 Quick Play
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={handleCreateRoom}
            isLoading={isJoining}
            disabled={isOffline}
          >
            ➕ Create Room
          </Button>
        </div>

        {/* Room List */}
        <div className={styles.roomList}>
          <h2>Available Rooms</h2>

          {isLoading ? (
            <div className={styles.loading}>Loading rooms...</div>
          ) : rooms.length === 0 ? (
            <div className={styles.empty}>
              No rooms available. Create one to start playing!
            </div>
          ) : (
            <div className={styles.rooms}>
              {rooms.map((room) => (
                <div key={room.roomId} className={styles.roomCard}>
                  <div className={styles.roomInfo}>
                    <span className={styles.roomId}>
                      Room {room.roomId.substring(0, 8)}
                    </span>
                    <span className={styles.players}>
                      👥 {room.clients}/{room.maxClients}
                    </span>
                    {room.metadata?.gameMode && (
                      <span className={styles.badge}>
                        {room.metadata.gameMode}
                      </span>
                    )}
                    {room.metadata?.phase && (
                      <span
                        className={`${styles.badge} ${
                          styles[room.metadata.phase]
                        }`}
                      >
                        {room.metadata.phase}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleJoinRoom(room.roomId)}
                    disabled={room.clients >= room.maxClients || isJoining}
                  >
                    Join
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
