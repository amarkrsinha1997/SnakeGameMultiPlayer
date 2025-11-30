# Snake Game Multiplayer - Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                     gameUI (React + Phaser)              │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │   Screens   │  │   Phaser    │  │   Services      │  │    │
│  │  │  (React UI) │◄─►│  (Game)    │  │  (API/WS/PWA)   │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│                     WebSocket + HTTP                             │
└──────────────────────────────┼───────────────────────────────────┘
                               │
┌──────────────────────────────┼───────────────────────────────────┐
│                         Server Layer                             │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   gameServer (Node.js)                   │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │   Colyseus  │  │   Express   │  │    Services     │  │    │
│  │  │   (Rooms)   │  │   (REST)    │  │  (Auth/Cache)   │  │    │
│  │  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘  │    │
│  └─────────┼────────────────┼──────────────────┼────────────┘    │
│            │                │                  │                 │
│            └────────────────┼──────────────────┘                 │
│                             │                                    │
└─────────────────────────────┼────────────────────────────────────┘
                              │
┌─────────────────────────────┼────────────────────────────────────┐
│                        Data Layer                                │
│  ┌───────────────────┐      │      ┌───────────────────────┐    │
│  │       Redis       │◄─────┴─────►│       MongoDB         │    │
│  │  (Primary Store)  │             │  (Persistent Store)   │    │
│  │                   │  Sync       │                       │    │
│  │ • Sessions        │────────────►│ • Users               │    │
│  │ • Game State      │             │ • Game Stats          │    │
│  │ • Leaderboards    │             │ • Historical Data     │    │
│  │ • Rate Limiting   │             │ • Leaderboard Archive │    │
│  └───────────────────┘             └───────────────────────┘    │
└──────────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Authentication Flow

```
Client                    Server                    Redis              MongoDB
  │                         │                         │                   │
  │── POST /auth/login ────►│                         │                   │
  │                         │──── Check User ────────────────────────────►│
  │                         │◄──── User Data ─────────────────────────────│
  │                         │                         │                   │
  │                         │── Validate Password ───►│                   │
  │                         │                         │                   │
  │                         │── Store Session ───────►│                   │
  │                         │                         │                   │
  │◄── JWT Tokens ──────────│                         │                   │
  │                         │                         │                   │
```

### 2. Game State Flow (Redis-First)

```
Client                    Server                    Redis              MongoDB
  │                         │                         │                   │
  │── Join Room ───────────►│                         │                   │
  │                         │── Create/Load State ───►│                   │
  │                         │◄── Cached State ────────│                   │
  │◄── Initial State ───────│                         │                   │
  │                         │                         │                   │
  │── direction: 'up' ─────►│                         │                   │
  │                         │── Update State ────────►│                   │
  │                         │                         │                   │
  │◄── State Patch ─────────│                         │                   │
  │                         │                         │                   │
  │                         │     (Every 30s)         │                   │
  │                         │── Sync to DB ──────────────────────────────►│
  │                         │                         │                   │
```

### 3. Leaderboard Flow

```
Client                    Server                    Redis              MongoDB
  │                         │                         │                   │
  │                         │    Game Over            │                   │
  │                         │── Update Score ────────►│                   │
  │                         │    (Sorted Set)         │                   │
  │                         │                         │                   │
  │── GET /leaderboard ────►│                         │                   │
  │                         │── Get Top 100 ─────────►│                   │
  │                         │◄── Leaderboard ─────────│                   │
  │◄── Leaderboard ─────────│                         │                   │
  │                         │                         │                   │
  │                         │     (Periodic)          │                   │
  │                         │── Archive to DB ───────────────────────────►│
  │                         │                         │                   │
```

## Component Details

### Frontend (gameUI)

#### React Layer
- **Screens**: Screen-based navigation (MainMenu, Lobby, Game, GameOver, Settings)
- **Hooks**: State management (useAuth, useColyseus, useOfflineStatus)
- **Services**: API clients (colyseus, api, offlineStorage)

#### Phaser Layer
- **BootScene**: Initial configuration
- **PreloaderScene**: Asset generation and loading
- **SnakeGameScene**: Main game rendering and input handling

#### Communication
- **EventBus**: Phaser EventEmitter for React↔Phaser communication
- **State Sync**: Colyseus state automatically synchronized

### Backend (gameServer)

#### Colyseus Layer
- **SnakeRoom**: Main game room with full game logic
- **Schemas**: Type-safe state definitions using @colyseus/schema
- **Presence**: Redis-backed for multi-server scaling

#### Express Layer
- **Auth Routes**: Register, login, refresh, profile
- **Health Routes**: Server health checks
- **Middleware**: JWT validation, rate limiting

#### Services
- **RedisService**: Primary data operations
- **DatabaseService**: MongoDB persistence
- **AuthService**: JWT token management
- **SyncService**: Redis → MongoDB synchronization

## State Schema

```typescript
// Root State
SnakeGameState {
  players: Map<string, Player>
  eggs: Map<string, Egg>
  gridWidth: number
  gridHeight: number
  gameMode: 'easy' | 'medium' | 'hard'
  collisionMode: 'death' | 'penalty'
  gameStarted: boolean
  gameEnded: boolean
  winnerId: string
}

// Player State
Player {
  id: string
  sessionId: string
  name: string
  score: number
  isAlive: boolean
  isReady: boolean
  snake: Snake
  effects: string[]
}

// Snake State
Snake {
  headX: number
  headY: number
  direction: 'up' | 'down' | 'left' | 'right'
  segments: Position[]
  color: number
  speed: number
}

// Egg State
Egg {
  id: string
  x: number
  y: number
  type: EggType
  value: number
  spawnTime: number
}
```

## Scaling Considerations

### Horizontal Scaling

```
                    Load Balancer
                         │
         ┌───────────────┼───────────────┐
         │               │               │
    ┌────▼────┐    ┌────▼────┐    ┌────▼────┐
    │ Server1 │    │ Server2 │    │ Server3 │
    └────┬────┘    └────┬────┘    └────┬────┘
         │               │               │
         └───────────────┼───────────────┘
                         │
              ┌──────────┴──────────┐
              │                     │
         ┌────▼────┐          ┌────▼────┐
         │  Redis  │          │ MongoDB │
         │ Cluster │          │ Replica │
         └─────────┘          └─────────┘
```

### Key Strategies
1. **Session Affinity**: Use Redis presence for room discovery
2. **State Sharding**: Each room maintains own state
3. **Database Sharding**: Shard by user ID for horizontal scale
4. **CDN**: Static assets served via CDN

## Security

### Authentication
- JWT access tokens (15 min expiry)
- Refresh tokens (7 day expiry)
- Password hashing with bcrypt (12 rounds)

### Input Validation
- Rate limiting on all endpoints
- Input sanitization
- WebSocket message validation

### Data Protection
- HTTPS/WSS in production
- Environment-based secrets
- No sensitive data in client state
