import * as Colyseus from "colyseus.js";

/**
 * Colyseus Client Service
 *
 * Handles connection to the Colyseus game server
 */

const SERVER_URL = import.meta.env.VITE_WS_URL || "ws://localhost:2567";

class ColyseusService {
  private client: Colyseus.Client | null = null;
  private currentRoom: Colyseus.Room | null = null;

  /**
   * Initialize the Colyseus client
   */
  getClient(): Colyseus.Client {
    if (!this.client) {
      this.client = new Colyseus.Client(SERVER_URL);
    }
    return this.client;
  }

  /**
   * Join or create a room
   */
  async joinOrCreate<T>(
    roomName: string,
    options: Record<string, unknown> = {}
  ): Promise<Colyseus.Room<T>> {
    const client = this.getClient();

    try {
      const room = await client.joinOrCreate<T>(roomName, options);
      this.currentRoom = room;
      return room;
    } catch (error) {
      console.error("Failed to join room:", error);
      throw error;
    }
  }

  /**
   * Join a specific room by ID
   */
  async joinById<T>(
    roomId: string,
    options: Record<string, unknown> = {}
  ): Promise<Colyseus.Room<T>> {
    const client = this.getClient();

    try {
      const room = await client.joinById<T>(roomId, options);
      this.currentRoom = room;
      return room;
    } catch (error) {
      console.error("Failed to join room:", error);
      throw error;
    }
  }

  /**
   * Create a new room
   */
  async create<T>(
    roomName: string,
    options: Record<string, unknown> = {}
  ): Promise<Colyseus.Room<T>> {
    const client = this.getClient();

    try {
      const room = await client.create<T>(roomName, options);
      this.currentRoom = room;
      return room;
    } catch (error) {
      console.error("Failed to create room:", error);
      throw error;
    }
  }

  /**
   * Get available rooms
   */
  async getAvailableRooms(roomName: string): Promise<Colyseus.RoomAvailable[]> {
    const client = this.getClient();

    try {
      return await client.getAvailableRooms(roomName);
    } catch (error) {
      console.error("Failed to get rooms:", error);
      return [];
    }
  }

  /**
   * Leave the current room
   */
  async leaveRoom(consented: boolean = true): Promise<void> {
    if (this.currentRoom) {
      await this.currentRoom.leave(consented);
      this.currentRoom = null;
    }
  }

  /**
   * Get the current room
   */
  getCurrentRoom(): Colyseus.Room | null {
    return this.currentRoom;
  }

  /**
   * Send a message to the current room
   */
  send(type: string, message?: unknown): void {
    if (this.currentRoom) {
      this.currentRoom.send(type, message);
    }
  }

  /**
   * Reconnect to a room
   */
  async reconnect<T>(
    roomId: string,
    sessionId: string
  ): Promise<Colyseus.Room<T>> {
    const client = this.getClient();

    try {
      const room = await client.reconnect<T>(roomId, sessionId);
      this.currentRoom = room;
      return room;
    } catch (error) {
      console.error("Failed to reconnect:", error);
      throw error;
    }
  }
}

export const colyseusService = new ColyseusService();
export { Colyseus };
