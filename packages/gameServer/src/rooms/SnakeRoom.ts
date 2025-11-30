import { Room, Client, Delayed } from "@colyseus/core";
import {
  SnakeGameState,
  GamePhase,
  Player,
  Egg,
  createEgg,
  SnakeSegment,
} from "./schemas/index.js";
import {
  config,
  GameMode,
  CollisionMode,
  EggType,
  selectRandomSpecialEgg,
  getSpecialEggSpawnInterval,
  PLAYER_COLORS,
  DIRECTIONS,
  OPPOSITE_DIRECTIONS,
  DEFAULT_GAME_SETTINGS,
  Direction,
} from "../config/index.js";
import { authService, redisService, syncService } from "../services/index.js";

/**
 * Join Options
 */
interface JoinOptions {
  token?: string;
  username?: string;
  gameMode?: GameMode;
  collisionMode?: CollisionMode;
}

/**
 * Snake Game Room
 *
 * Handles multiplayer snake game logic with:
 * - Multiple egg types
 * - Configurable collision modes (death/penalty)
 * - Easy/Medium/Hard difficulty
 * - Special egg spawning
 */
export class SnakeRoom extends Room<SnakeGameState> {
  maxClients = config.maxPlayersPerRoom;

  private gameLoop: Delayed | null = null;
  private specialEggTimer: Delayed | null = null;
  private usedColors: Set<string> = new Set();
  private playerUserIds: Map<string, string> = new Map(); // sessionId -> userId

  // ==================== Room Lifecycle ====================

  onCreate(options: JoinOptions) {
    console.log(`🎮 Room created: ${this.roomId}`);

    // Initialize state
    this.setState(new SnakeGameState());
    this.state.roomId = this.roomId;
    this.state.gridWidth = config.grid.width;
    this.state.gridHeight = config.grid.height;
    this.state.maxPlayers = config.maxPlayersPerRoom;
    this.state.gameMode = options.gameMode || "medium";
    this.state.collisionMode = options.collisionMode || config.collisionMode;
    this.state.collisionPenaltyPoints = config.collisionPenaltyPoints;
    this.state.collisionPenaltySize = config.collisionPenaltySize;

    // Register message handlers
    this.registerMessageHandlers();

    // Track room in Redis
    this.trackRoom();
  }

  async onAuth(client: Client, options: JoinOptions): Promise<boolean> {
    // Allow guest play
    if (!options.token) {
      return true;
    }

    // Verify JWT token
    const result = await authService.verifyToken(options.token);
    return result.success;
  }

  async onJoin(client: Client, options: JoinOptions) {
    console.log(`👤 Player joined: ${client.sessionId}`);

    // Get user info
    let userId = `guest_${client.sessionId}`;
    let username =
      options.username || `Player${this.state.getPlayerCount() + 1}`;
    let displayName = username;
    let isGuest = true;

    if (options.token) {
      const authResult = await authService.verifyToken(options.token);
      if (authResult.success && authResult.user) {
        userId = authResult.user.id;
        username = authResult.user.username;
        displayName = authResult.user.displayName;
        isGuest = false;
      }
    }

    // Create player
    const player = new Player();
    player.sessionId = client.sessionId;
    player.userId = userId;
    player.username = username;
    player.displayName = displayName;
    player.color = this.getAvailableColor();
    player.isGuest = isGuest;

    // Initialize snake
    this.initializeSnake(player);

    // Add to state
    this.state.players.set(client.sessionId, player);
    this.playerUserIds.set(client.sessionId, userId);

    // Update room tracking
    this.trackRoom();

    // Notify other players
    this.broadcast(
      "playerJoined",
      {
        sessionId: client.sessionId,
        username: displayName,
      },
      { except: client }
    );
  }

  onLeave(client: Client, consented: boolean) {
    console.log(`👤 Player left: ${client.sessionId}`);

    const player = this.state.players.get(client.sessionId);
    if (player) {
      // Return color to pool
      this.usedColors.delete(player.color);

      // Mark as disconnected if game is in progress
      if (this.state.isPlaying()) {
        player.connected = false;
        player.snake.alive = false;

        // Check if game should end
        this.checkGameEnd();
      } else {
        // Remove from state if waiting
        this.state.players.delete(client.sessionId);
      }
    }

    this.playerUserIds.delete(client.sessionId);
    this.trackRoom();
  }

  onDispose() {
    console.log(`🎮 Room disposed: ${this.roomId}`);

    // Stop timers
    if (this.gameLoop) {
      this.gameLoop.clear();
    }
    if (this.specialEggTimer) {
      this.specialEggTimer.clear();
    }

    // Remove from Redis
    redisService.removeActiveRoom(this.roomId);
    redisService.deleteGameState(this.roomId);
  }

  // ==================== Message Handlers ====================

  private registerMessageHandlers() {
    // Player ready
    this.onMessage("ready", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player && this.state.isWaiting()) {
        player.ready = true;
        this.checkStartGame();
      }
    });

    // Player unready
    this.onMessage("unready", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player && this.state.isWaiting()) {
        player.ready = false;
      }
    });

    // Player movement
    this.onMessage("move", (client, direction: string) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !player.snake.alive || !this.state.isPlaying()) return;

      // Validate direction
      if (!DIRECTIONS[direction as Direction]) return;

      // Handle reversed controls
      let actualDirection = direction;
      if (player.snake.isReversed) {
        actualDirection = OPPOSITE_DIRECTIONS[direction] || direction;
      }

      // Prevent 180-degree turns
      const opposite = OPPOSITE_DIRECTIONS[player.snake.direction];
      if (actualDirection !== opposite) {
        player.snake.nextDirection = actualDirection;
      }

      player.markActive();
    });

    // Heartbeat
    this.onMessage("heartbeat", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.markActive();
      }
    });

    // Chat message (optional)
    this.onMessage("chat", (client, message: string) => {
      const player = this.state.players.get(client.sessionId);
      if (player && message.length <= 200) {
        this.broadcast("chat", {
          sessionId: client.sessionId,
          username: player.displayName,
          message: message.substring(0, 200),
        });
      }
    });
  }

  // ==================== Game Flow ====================

  private checkStartGame() {
    if (this.state.areAllPlayersReady()) {
      this.startCountdown();
    }
  }

  private startCountdown() {
    this.state.setPhase(GamePhase.COUNTDOWN);
    this.state.countdown = DEFAULT_GAME_SETTINGS.countdownSeconds;

    const countdownInterval = this.clock.setInterval(() => {
      this.state.countdown--;

      if (this.state.countdown <= 0) {
        countdownInterval.clear();
        this.startGame();
      }
    }, 1000);
  }

  private startGame() {
    this.state.setPhase(GamePhase.PLAYING);

    // Spawn initial eggs
    this.spawnEggs(DEFAULT_GAME_SETTINGS.initialFoodCount);

    // Start game loop
    const tickRate = config.gameTickRate;
    this.gameLoop = this.clock.setInterval(() => {
      this.gameTick();
    }, tickRate);

    // Start special egg spawner
    this.scheduleSpecialEgg();

    console.log(`🎮 Game started in room ${this.roomId}`);
  }

  private gameTick() {
    this.state.gameTime += config.gameTickRate;

    // Update each player's snake
    for (const player of this.state.players.values()) {
      if (!player.snake.alive) continue;

      // Update effects
      player.snake.updateEffects();

      // Check if it's time to move
      const speedModifier = player.snake.getSpeedModifier();
      const moveInterval = this.getSpeedForMode() * speedModifier;

      if (Date.now() - player.snake.lastMoveTime >= moveInterval) {
        this.moveSnake(player);
        player.snake.lastMoveTime = Date.now();
      }
    }

    // Check for expired eggs
    this.removeExpiredEggs();

    // Handle magnet effect
    this.handleMagnetEffect();

    // Save game state periodically to Redis
    if (this.state.gameTime % 5000 === 0) {
      this.saveGameState();
    }
  }

  private moveSnake(player: Player) {
    const snake = player.snake;
    const head = snake.getHead();
    if (!head) return;

    // Apply buffered direction
    snake.direction = snake.nextDirection;

    // Calculate new head position
    const dir = DIRECTIONS[snake.direction as Direction];
    const newX = head.x + dir.x;
    const newY = head.y + dir.y;

    // Check wall collision
    if (!this.state.isPositionInBounds(newX, newY)) {
      this.handleSnakeDeath(player, "wall");
      return;
    }

    // Check self collision
    if (snake.collidesWithBody(newX, newY)) {
      this.handleSnakeDeath(player, "self");
      return;
    }

    // Check collision with other snakes
    const collision = this.checkSnakeCollision(player, newX, newY);
    if (collision) {
      return; // Collision handler decides what to do
    }

    // Move snake
    const newHead = new SnakeSegment(newX, newY);
    snake.segments.unshift(newHead);

    // Check food collision
    const eatenEgg = this.checkEggCollision(player, newX, newY);
    if (!eatenEgg) {
      // Remove tail if no food eaten
      snake.segments.pop();
    }
  }

  private checkSnakeCollision(player: Player, x: number, y: number): boolean {
    // Ghost mode - pass through other snakes
    if (player.snake.isGhost) return false;

    for (const [sessionId, other] of this.state.players) {
      if (sessionId === player.sessionId || !other.snake.alive) continue;

      // Check if colliding with other snake's body
      if (other.snake.collidesWithAny(x, y)) {
        // Check if other snake is ghost
        if (other.snake.isGhost) continue;

        // Handle collision based on mode
        if (this.state.getCollisionMode() === "death") {
          // Check for shield
          if (player.snake.hasShield) {
            player.snake.removeEffect("shield");
            return false;
          }
          this.handleSnakeDeath(player, "collision", other);
        } else {
          // Penalty mode
          this.handleCollisionPenalty(player, other);
        }
        return true;
      }
    }

    return false;
  }

  private handleSnakeDeath(player: Player, cause: string, killer?: Player) {
    player.snake.alive = false;
    player.deaths++;

    if (killer) {
      killer.kills++;
      killer.addScore(50); // Bonus for kill
    }

    this.broadcast("playerDied", {
      sessionId: player.sessionId,
      username: player.displayName,
      cause,
      killerId: killer?.sessionId,
      killerName: killer?.displayName,
    });

    this.checkGameEnd();
  }

  private handleCollisionPenalty(player: Player, other: Player) {
    // Deduct points
    player.subtractScore(this.state.collisionPenaltyPoints);

    // Shrink snake
    const shrinkAmount = Math.min(
      this.state.collisionPenaltySize,
      player.snake.getLength() - DEFAULT_GAME_SETTINGS.minSnakeLength
    );

    for (let i = 0; i < shrinkAmount; i++) {
      if (player.snake.segments.length > DEFAULT_GAME_SETTINGS.minSnakeLength) {
        player.snake.segments.pop();
      }
    }

    // Killer gets bonus
    other.kills++;
    other.addScore(Math.floor(this.state.collisionPenaltyPoints / 2));

    this.broadcast("collisionPenalty", {
      sessionId: player.sessionId,
      username: player.displayName,
      pointsLost: this.state.collisionPenaltyPoints,
      sizeLost: shrinkAmount,
    });
  }

  private checkEggCollision(player: Player, x: number, y: number): Egg | null {
    const egg = this.state.getEggAt(x, y);
    if (!egg) return null;

    // Eat the egg
    player.addScore(egg.points);
    player.eggsEaten++;

    if (egg.isSpecial) {
      player.specialEggsEaten++;
    }

    // Handle growth
    if (egg.growthAmount > 0) {
      // Add extra segments
      for (let i = 0; i < egg.growthAmount - 1; i++) {
        const tail = player.snake.getTail();
        if (tail) {
          player.snake.segments.push(new SnakeSegment(tail.x, tail.y));
        }
      }
    } else if (egg.growthAmount < 0) {
      // Shrink snake
      const shrinkAmount = Math.min(
        Math.abs(egg.growthAmount),
        player.snake.getLength() - DEFAULT_GAME_SETTINGS.minSnakeLength
      );
      for (let i = 0; i < shrinkAmount; i++) {
        if (
          player.snake.segments.length > DEFAULT_GAME_SETTINGS.minSnakeLength
        ) {
          player.snake.segments.pop();
        }
      }
    }

    // Apply effect if any
    const effectType = egg.getEffectType();
    if (effectType && egg.duration > 0) {
      player.snake.addEffect(effectType, egg.duration);
    }

    // Remove egg
    this.state.eggs.delete(egg.id);

    // Spawn replacement if normal egg
    if (!egg.isSpecial) {
      this.spawnEggs(1);
    }

    // Broadcast
    this.broadcast("eggEaten", {
      sessionId: player.sessionId,
      eggType: egg.eggType,
      points: egg.points,
      isSpecial: egg.isSpecial,
    });

    return egg;
  }

  private checkGameEnd() {
    const alivePlayers = this.state.getAlivePlayers();

    if (alivePlayers.length <= 1) {
      this.endGame(alivePlayers[0]);
    }
  }

  private async endGame(winner?: Player) {
    this.state.setPhase(GamePhase.ENDED);

    // Stop timers
    if (this.gameLoop) {
      this.gameLoop.clear();
      this.gameLoop = null;
    }
    if (this.specialEggTimer) {
      this.specialEggTimer.clear();
      this.specialEggTimer = null;
    }

    // Set winner
    if (winner) {
      this.state.winnerId = winner.sessionId;
      this.state.winnerName = winner.displayName;
    }

    // Calculate placements
    const leaderboard = this.state.getLeaderboard();
    leaderboard.forEach((player, index) => {
      player.placement = index + 1;
    });

    // Queue stats for sync to MongoDB
    await this.saveGameResults();

    // Broadcast game over
    this.broadcast("gameOver", {
      winnerId: winner?.sessionId,
      winnerName: winner?.displayName,
      leaderboard: leaderboard.map((p) => ({
        sessionId: p.sessionId,
        username: p.displayName,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        placement: p.placement,
      })),
      duration: this.state.getGameDuration(),
    });

    console.log(
      `🏆 Game ended in room ${this.roomId}. Winner: ${
        winner?.displayName || "None"
      }`
    );

    // Disconnect after delay
    this.clock.setTimeout(() => {
      this.disconnect();
    }, 10000);
  }

  // ==================== Egg Management ====================

  private spawnEggs(count: number, type: EggType = EggType.NORMAL) {
    for (let i = 0; i < count; i++) {
      const position = this.state.getRandomEmptyPosition();
      if (!position) continue;

      const egg = createEgg(position.x, position.y, type);
      this.state.eggs.set(egg.id, egg);
    }
  }

  private scheduleSpecialEgg() {
    const interval = getSpecialEggSpawnInterval(this.state.getGameMode());
    const delay = interval.min + Math.random() * (interval.max - interval.min);

    this.specialEggTimer = this.clock.setTimeout(() => {
      if (this.state.isPlaying()) {
        this.spawnSpecialEgg();
        this.scheduleSpecialEgg();
      }
    }, delay);
  }

  private spawnSpecialEgg() {
    if (this.state.getSpecialEggs().length >= 3) return; // Max 3 special eggs

    const position = this.state.getRandomEmptyPosition();
    if (!position) return;

    const eggType = selectRandomSpecialEgg(this.state.getGameMode());
    const egg = createEgg(position.x, position.y, eggType);
    this.state.eggs.set(egg.id, egg);

    this.broadcast("specialEggSpawned", {
      id: egg.id,
      type: egg.eggType,
      x: egg.x,
      y: egg.y,
    });
  }

  private removeExpiredEggs() {
    for (const [id, egg] of this.state.eggs) {
      if (egg.isExpired()) {
        this.state.eggs.delete(id);
      }
    }
  }

  private handleMagnetEffect() {
    for (const player of this.state.players.values()) {
      if (!player.snake.alive || !player.snake.hasMagnet) continue;

      const head = player.snake.getHead();
      if (!head) continue;

      // Move nearby eggs towards snake
      for (const egg of this.state.eggs.values()) {
        const distance = egg.distanceTo(head.x, head.y);
        if (distance > 0 && distance <= 5) {
          // Move egg one step closer
          const dx = Math.sign(head.x - egg.x);
          const dy = Math.sign(head.y - egg.y);

          const newX = egg.x + dx;
          const newY = egg.y + dy;

          if (this.state.isPositionInBounds(newX, newY)) {
            egg.x = newX;
            egg.y = newY;
          }
        }
      }
    }
  }

  // ==================== Helper Methods ====================

  private initializeSnake(player: Player) {
    const snake = player.snake;
    const gridW = this.state.gridWidth;
    const gridH = this.state.gridHeight;

    // Find a safe spawn position
    const margin = 5;
    let startX: number, startY: number;
    let attempts = 0;

    do {
      startX = margin + Math.floor(Math.random() * (gridW - 2 * margin));
      startY = margin + Math.floor(Math.random() * (gridH - 2 * margin));
      attempts++;
    } while (this.isSpawnOccupied(startX, startY) && attempts < 50);

    // Create initial snake segments
    for (let i = 0; i < DEFAULT_GAME_SETTINGS.initialSnakeLength; i++) {
      snake.segments.push(new SnakeSegment(startX - i, startY));
    }

    // Set speed based on game mode
    snake.speed = this.getSpeedForMode();
  }

  private isSpawnOccupied(x: number, y: number): boolean {
    const checkRange = 5;

    for (const player of this.state.players.values()) {
      for (const segment of player.snake.segments) {
        if (
          Math.abs(segment.x - x) < checkRange &&
          Math.abs(segment.y - y) < checkRange
        ) {
          return true;
        }
      }
    }

    return false;
  }

  private getAvailableColor(): string {
    for (const color of PLAYER_COLORS) {
      if (!this.usedColors.has(color)) {
        this.usedColors.add(color);
        return color;
      }
    }
    // Fallback to random color
    return `#${Math.floor(Math.random() * 16777215).toString(16)}`;
  }

  private getSpeedForMode(): number {
    return config.speed[this.state.getGameMode()];
  }

  // ==================== Persistence ====================

  private async trackRoom() {
    await redisService.trackActiveRoom(this.roomId, {
      roomId: this.roomId,
      playerCount: this.state.getPlayerCount(),
      maxPlayers: this.maxClients,
      gameMode: this.state.gameMode,
      phase: this.state.phase,
      createdAt: this.state.createdAt,
    });
  }

  private async saveGameState() {
    await redisService.saveGameState(this.roomId, {
      phase: this.state.phase,
      gameTime: this.state.gameTime,
      playerCount: this.state.getPlayerCount(),
      aliveCount: this.state.getAlivePlayerCount(),
    });
  }

  private async saveGameResults() {
    // Queue game stats for sync
    const gameStats = {
      roomId: this.roomId,
      gameMode: this.state.gameMode,
      collisionMode: this.state.collisionMode,
      players: Array.from(this.state.players.values()).map((p) => ({
        userId: p.userId,
        username: p.username,
        ...p.getSessionStats(),
      })),
      winnerId: this.state.winnerId
        ? this.playerUserIds.get(this.state.winnerId)
        : undefined,
      duration: this.state.getGameDuration(),
      startedAt: new Date(this.state.startedAt),
      endedAt: new Date(this.state.endedAt),
    };

    await syncService.queueGameStats(gameStats);

    // Update Redis leaderboard and queue for MongoDB sync
    for (const player of this.state.players.values()) {
      if (!player.isGuest) {
        // Update Redis leaderboard
        await redisService.updateLeaderboard(
          player.userId,
          player.score,
          this.state.gameMode
        );

        // Queue user stats update
        await syncService.queueUserStats(player.userId, {
          gamesPlayed: 1,
          wins: player.placement === 1 ? 1 : 0,
          losses: player.placement !== 1 ? 1 : 0,
          totalScore: player.score,
          eggsEaten: player.eggsEaten,
          specialEggsEaten: player.specialEggsEaten,
          kills: player.kills,
          deaths: player.deaths,
        });

        // Queue leaderboard entry
        await syncService.queueLeaderboardEntry({
          userId: player.userId,
          username: player.username,
          score: player.score,
          gameMode: this.state.gameMode,
        });
      }
    }
  }
}
