# Backend Instructions

This document provides comprehensive instructions for working with the Snake Game Multiplayer backend (`gameServer` package).

## Overview

The backend is built with:
- **Colyseus** - Real-time multiplayer game framework
- **Express** - HTTP server for REST API
- **Redis** - In-memory data store for game state, sessions, and leaderboards
- **MongoDB** - Persistent storage for users, game stats, and historical data
- **TypeScript** - Type-safe development

## Architecture

```
packages/gameServer/
├── src/
│   ├── config/           # Configuration files
│   │   ├── environment.ts   # Environment variables & enums
│   │   ├── game.config.ts   # Game settings per difficulty
│   │   └── eggs.config.ts   # Egg types and effects
│   ├── services/         # Core services
│   │   ├── redis.service.ts    # Redis operations
│   │   ├── database.service.ts # MongoDB models & operations
│   │   ├── auth.service.ts     # JWT authentication
│   │   └── sync.service.ts     # Redis -> MongoDB sync
│   ├── rooms/            # Colyseus rooms
│   │   ├── schemas/      # State schemas
│   │   └── SnakeRoom.ts  # Main game room
│   └── index.ts          # Server entry point
```

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm
- Docker & Docker Compose (for Redis/MongoDB)

### Development Setup

1. Start infrastructure:
```bash
docker-compose -f docker-compose.dev.yml up -d
```

2. Install dependencies:
```bash
cd packages/gameServer
pnpm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. Start development server:
```bash
pnpm dev
```

Server runs at `http://localhost:3000`

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment | development |
| `REDIS_URL` | Redis connection | redis://localhost:6379 |
| `MONGODB_URI` | MongoDB connection | mongodb://localhost:27017/snakegame |
| `JWT_SECRET` | JWT signing secret | (required) |
| `JWT_REFRESH_SECRET` | Refresh token secret | (required) |

### Game Modes

```typescript
enum GameMode {
  EASY = 'easy',      // 150ms tick rate
  MEDIUM = 'medium',  // 100ms tick rate
  HARD = 'hard',      // 70ms tick rate
}
```

### Collision Modes

```typescript
enum CollisionMode {
  DEATH = 'death',              // Snake dies on collision
  SIZE_REDUCTION = 'penalty',   // Snake shrinks and loses points
}
```

## API Endpoints

### Authentication

#### Register
```http
POST /auth/register
Content-Type: application/json

{
  "username": "player1",
  "email": "player@example.com",
  "password": "securepassword"
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "player@example.com",
  "password": "securepassword"
}
```

Response:
```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": {
    "id": "...",
    "username": "player1",
    "email": "player@example.com"
  }
}
```

#### Refresh Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJ..."
}
```

#### Get Profile
```http
GET /auth/profile
Authorization: Bearer <accessToken>
```

### Game

#### Health Check
```http
GET /health
```

## Colyseus Rooms

### SnakeRoom

The main game room handling multiplayer snake gameplay.

#### Joining
```typescript
const room = await client.joinOrCreate('snake_room', {
  name: 'PlayerName',
  gameMode: 'medium',
  collisionMode: 'death'
});
```

#### Messages

**Client -> Server:**
- `direction` - Change snake direction
  ```typescript
  room.send('direction', 'up' | 'down' | 'left' | 'right');
  ```

**Server -> Client:**
- State automatically synced via Colyseus schema

#### State Schema

```typescript
interface SnakeGameState {
  players: MapSchema<Player>;
  eggs: MapSchema<Egg>;
  gridWidth: number;
  gridHeight: number;
  gameMode: string;
  collisionMode: string;
  gameStarted: boolean;
  gameEnded: boolean;
  winnerId: string;
}

interface Player {
  id: string;
  name: string;
  score: number;
  isAlive: boolean;
  snake: Snake;
}

interface Snake {
  headX: number;
  headY: number;
  direction: string;
  segments: ArraySchema<Position>;
  color: number;
}

interface Egg {
  id: string;
  x: number;
  y: number;
  type: string;
  value: number;
}
```

## Services

### Redis Service

Primary data layer for real-time operations:

```typescript
// Session management
await redisService.setSession(userId, token, ttl);
await redisService.getSession(userId);

// Leaderboard
await redisService.updateLeaderboard(userId, score);
await redisService.getLeaderboard(limit);

// Game state caching
await redisService.cacheGameState(roomId, state);
await redisService.getCachedGameState(roomId);
```

### Sync Service

Periodically syncs Redis data to MongoDB:

```typescript
// Sync runs every 30 seconds by default
const syncService = new SyncService();
syncService.startSync(30000);
```

### Auth Service

JWT-based authentication:

```typescript
// Tokens
const tokens = authService.generateTokens(userId);
const payload = authService.verifyAccessToken(token);

// Password hashing
const hash = await authService.hashPassword(password);
const valid = await authService.comparePasswords(password, hash);
```

## Game Logic

### Egg Types

| Type | Color | Points | Effect |
|------|-------|--------|--------|
| Normal | Red | 10 | Grow by 1 |
| Bonus | Gold | 50 | Extra points |
| Speed Boost | Green | 15 | Faster movement |
| Speed Slow | Blue | 15 | Slower movement |
| Growth | Purple | 20 | Grow by 3 |
| Ghost | Gray | 25 | Pass through snakes |
| Shield | Cyan | 30 | Survive one collision |
| Magnet | Pink | 35 | Attract nearby eggs |

### Win Conditions

1. **Time Limit** - Highest score when timer ends
2. **Last Standing** - Only surviving player
3. **Score Limit** - First to reach target score

## Deployment

### Docker

Build and run:
```bash
docker build -f Dockerfile.server -t snake-server .
docker run -p 3000:3000 snake-server
```

### PM2

Production with PM2:
```bash
pnpm build
pm2 start ecosystem.config.cjs
```

## Testing

```bash
# Run tests
pnpm test

# Run tests with coverage
pnpm test:coverage
```

## Troubleshooting

### Redis Connection Issues
- Ensure Redis is running: `docker-compose ps`
- Check REDIS_URL in .env
- Verify network connectivity

### MongoDB Connection Issues
- Ensure MongoDB is running: `docker-compose ps`
- Check MONGODB_URI in .env
- Verify authentication credentials

### Colyseus Room Issues
- Check server logs for errors
- Verify client is connecting to correct URL
- Ensure WebSocket connections are not blocked
