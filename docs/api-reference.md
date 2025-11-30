# Snake Game Multiplayer - API Reference

## Base URLs

| Environment | URL |
|-------------|-----|
| Development | `http://localhost:3000` |
| Production | `https://api.yourdomain.com` |

## Authentication

All protected endpoints require a Bearer token in the Authorization header:

```http
Authorization: Bearer <accessToken>
```

---

## Auth Endpoints

### Register User

Create a new user account.

```http
POST /auth/register
Content-Type: application/json
```

**Request Body:**
```json
{
  "username": "string (3-20 chars, alphanumeric)",
  "email": "string (valid email)",
  "password": "string (min 6 chars)"
}
```

**Success Response (201):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "username": "player1",
    "email": "player@example.com",
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

**Error Responses:**
- `400` - Invalid input data
- `409` - Email or username already exists

---

### Login

Authenticate an existing user.

```http
POST /auth/login
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "string",
  "password": "string"
}
```

**Success Response (200):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "username": "player1",
    "email": "player@example.com"
  }
}
```

**Error Responses:**
- `400` - Missing credentials
- `401` - Invalid credentials

---

### Refresh Token

Get new access token using refresh token.

```http
POST /auth/refresh
Content-Type: application/json
```

**Request Body:**
```json
{
  "refreshToken": "string"
}
```

**Success Response (200):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Responses:**
- `400` - Missing refresh token
- `401` - Invalid or expired refresh token

---

### Get Profile

Get current user's profile. Requires authentication.

```http
GET /auth/profile
Authorization: Bearer <accessToken>
```

**Success Response (200):**
```json
{
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "username": "player1",
    "email": "player@example.com",
    "stats": {
      "gamesPlayed": 42,
      "wins": 15,
      "highScore": 2500,
      "totalScore": 45000
    },
    "createdAt": "2024-01-15T10:30:00.000Z"
  }
}
```

**Error Responses:**
- `401` - Invalid or expired token
- `404` - User not found

---

## Game Endpoints

### Health Check

Check server health status.

```http
GET /health
```

**Success Response (200):**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "uptime": 3600,
  "services": {
    "redis": "connected",
    "mongodb": "connected"
  }
}
```

---

### Get Leaderboard

Get top players leaderboard.

```http
GET /api/leaderboard?limit=100&mode=all
```

**Query Parameters:**
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| limit | number | 100 | Max results (1-1000) |
| mode | string | all | Game mode filter |

**Success Response (200):**
```json
{
  "leaderboard": [
    {
      "rank": 1,
      "userId": "507f1f77bcf86cd799439011",
      "username": "champion",
      "score": 5000,
      "gamesPlayed": 100,
      "wins": 45
    }
  ],
  "total": 1500,
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

---

## WebSocket (Colyseus)

### Connection

```javascript
const client = new Colyseus.Client('ws://localhost:3000');
```

### Join Room

```javascript
const room = await client.joinOrCreate('snake_room', {
  name: 'PlayerName',
  gameMode: 'medium',
  collisionMode: 'death'
});
```

**Room Options:**
| Option | Type | Default | Description |
|--------|------|---------|-------------|
| name | string | required | Player display name |
| gameMode | string | 'medium' | easy, medium, hard |
| collisionMode | string | 'death' | death, penalty |

### Room Messages

#### Client → Server

**Change Direction:**
```javascript
room.send('direction', 'up'); // up, down, left, right
```

**Player Ready:**
```javascript
room.send('ready', true);
```

**Request Restart:**
```javascript
room.send('restart');
```

#### Server → Client (via state changes)

State is automatically synchronized. Listen for changes:

```javascript
room.onStateChange((state) => {
  console.log('State updated:', state);
});

room.state.players.onAdd((player, key) => {
  console.log('Player joined:', player.name);
});

room.state.players.onRemove((player, key) => {
  console.log('Player left:', player.name);
});

room.state.eggs.onAdd((egg, key) => {
  console.log('Egg spawned:', egg.type);
});
```

### State Schema

```typescript
interface SnakeGameState {
  players: MapSchema<Player>;
  eggs: MapSchema<Egg>;
  gridWidth: number;       // Grid width in cells
  gridHeight: number;      // Grid height in cells
  gameMode: string;        // easy, medium, hard
  collisionMode: string;   // death, penalty
  gameStarted: boolean;
  gameEnded: boolean;
  winnerId: string;        // ID of winning player
  winnerName: string;      // Name of winning player
}

interface Player {
  id: string;
  sessionId: string;
  name: string;
  score: number;
  isAlive: boolean;
  isReady: boolean;
  snake: Snake;
  effects: ArraySchema<string>;  // Active effects
}

interface Snake {
  headX: number;
  headY: number;
  direction: string;
  segments: ArraySchema<Position>;
  color: number;
  speed: number;
}

interface Position {
  x: number;
  y: number;
}

interface Egg {
  id: string;
  x: number;
  y: number;
  type: string;
  value: number;
  spawnTime: number;
}
```

---

## Error Codes

| Code | Description |
|------|-------------|
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Invalid/missing token |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource doesn't exist |
| 409 | Conflict - Resource already exists |
| 429 | Too Many Requests - Rate limited |
| 500 | Internal Server Error |

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| /auth/* | 10 requests/minute |
| /api/* | 60 requests/minute |
| WebSocket messages | 20/second |

---

## Egg Types Reference

| Type | Value | Duration | Effect |
|------|-------|----------|--------|
| normal | 10 | - | Grow by 1 segment |
| bonus | 50 | - | Extra points |
| speed_boost | 15 | 5s | 1.5x speed |
| speed_slow | 15 | 5s | 0.7x speed |
| growth | 20 | - | Grow by 3 segments |
| ghost | 25 | 8s | Pass through snakes |
| shield | 30 | 10s | Survive one collision |
| magnet | 35 | 6s | Attract nearby eggs |
