import { useState, useEffect, useCallback, useRef } from "react";
import { colyseusService, Colyseus } from "../services";
import { offlineStorage } from "../services";

interface UseColyseusOptions<T> {
  roomName: string;
  options?: Record<string, unknown>;
  onStateChange?: (state: T) => void;
  onMessage?: (type: string, message: unknown) => void;
  onError?: (error: Error) => void;
  onLeave?: (code: number) => void;
}

interface UseColyseusResult<T> {
  room: Colyseus.Room<T> | null;
  state: T | null;
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  send: (type: string, message?: unknown) => void;
  reconnect: () => Promise<void>;
}

export function useColyseus<T>(
  options: UseColyseusOptions<T>
): UseColyseusResult<T> {
  const {
    roomName,
    options: roomOptions,
    onStateChange,
    onMessage,
    onError,
    onLeave,
  } = options;

  const [room, setRoom] = useState<Colyseus.Room<T> | null>(null);
  const [state, setState] = useState<T | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reconnectInfo = useRef<{ roomId: string; sessionId: string } | null>(
    null
  );

  // Connect to room
  const connect = useCallback(async () => {
    if (isConnecting || isConnected) return;

    setIsConnecting(true);
    setError(null);

    try {
      // Get auth token
      const auth = await offlineStorage.getAuth();
      const token = auth?.token;

      const newRoom = await colyseusService.joinOrCreate<T>(roomName, {
        ...roomOptions,
        token,
      });

      // Save reconnect info
      reconnectInfo.current = {
        roomId: newRoom.roomId,
        sessionId: newRoom.sessionId,
      };

      // Set up state change listener
      newRoom.onStateChange((newState) => {
        setState(newState as T);
        onStateChange?.(newState as T);
      });

      // Set up message listener
      newRoom.onMessage("*", (type, message) => {
        onMessage?.(type as string, message);
      });

      // Set up error listener
      newRoom.onError((code, message) => {
        const err = new Error(`Room error ${code}: ${message}`);
        setError(err.message);
        onError?.(err);
      });

      // Set up leave listener
      newRoom.onLeave((code) => {
        setIsConnected(false);
        setRoom(null);
        setState(null);
        onLeave?.(code);
      });

      setRoom(newRoom);
      setIsConnected(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connection failed";
      setError(message);
      onError?.(err instanceof Error ? err : new Error(message));
    } finally {
      setIsConnecting(false);
    }
  }, [
    roomName,
    roomOptions,
    isConnecting,
    isConnected,
    onStateChange,
    onMessage,
    onError,
    onLeave,
  ]);

  // Disconnect from room
  const disconnect = useCallback(async () => {
    if (room) {
      await colyseusService.leaveRoom(true);
      setRoom(null);
      setState(null);
      setIsConnected(false);
    }
  }, [room]);

  // Send message to room
  const send = useCallback(
    (type: string, message?: unknown) => {
      if (room) {
        room.send(type, message);
      }
    },
    [room]
  );

  // Reconnect to room
  const reconnect = useCallback(async () => {
    if (!reconnectInfo.current) {
      return connect();
    }

    setIsConnecting(true);
    setError(null);

    try {
      const newRoom = await colyseusService.reconnect<T>(
        reconnectInfo.current.roomId,
        reconnectInfo.current.sessionId
      );

      newRoom.onStateChange((newState) => {
        setState(newState as T);
        onStateChange?.(newState as T);
      });

      newRoom.onMessage("*", (type, message) => {
        onMessage?.(type as string, message);
      });

      newRoom.onError((code, message) => {
        const err = new Error(`Room error ${code}: ${message}`);
        setError(err.message);
        onError?.(err);
      });

      newRoom.onLeave((code) => {
        setIsConnected(false);
        setRoom(null);
        setState(null);
        onLeave?.(code);
      });

      setRoom(newRoom);
      setIsConnected(true);
    } catch (err) {
      // Reconnect failed, try fresh connection
      reconnectInfo.current = null;
      await connect();
    } finally {
      setIsConnecting(false);
    }
  }, [connect, onStateChange, onMessage, onError, onLeave]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (room) {
        colyseusService.leaveRoom(true);
      }
    };
  }, [room]);

  return {
    room,
    state,
    isConnected,
    isConnecting,
    error,
    connect,
    disconnect,
    send,
    reconnect,
  };
}
