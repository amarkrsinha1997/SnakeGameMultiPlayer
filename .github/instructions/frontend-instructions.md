# Frontend Instructions

This document provides comprehensive instructions for working with the Snake Game Multiplayer frontend (`gameUI` package).

## Overview

The frontend is built with:
- **React 19** - UI framework
- **Phaser 3** - Game engine for rendering
- **Vite** - Build tool and dev server
- **Colyseus.js** - Real-time multiplayer client
- **PWA** - Progressive Web App support with offline capabilities
- **TypeScript** - Type-safe development

## Architecture

```
packages/gameUI/
├── public/              # Static assets
│   ├── favicon.svg
│   ├── pwa-192x192.svg
│   └── pwa-512x512.svg
├── src/
│   ├── components/      # React components
│   │   ├── screens/     # Screen-based navigation
│   │   └── ui/          # Reusable UI components
│   ├── game/            # Phaser game
│   │   ├── scenes/      # Game scenes
│   │   ├── EventBus.ts  # React-Phaser communication
│   │   └── PhaserGame.tsx
│   ├── hooks/           # Custom React hooks
│   ├── services/        # API and data services
│   ├── styles/          # Global styles
│   ├── App.tsx          # Main app with routing
│   └── main.tsx         # Entry point
├── index.html
└── vite.config.ts       # Vite + PWA config
```

## Getting Started

### Prerequisites
- Node.js 20+
- pnpm

### Development Setup

1. Install dependencies:
```bash
cd packages/gameUI
pnpm install
```

2. Copy environment file:
```bash
cp .env.example .env
```

3. Start development server:
```bash
pnpm dev
```

App runs at `http://localhost:5173`

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_SERVER_URL` | Backend server URL | http://localhost:3000 |
| `VITE_WS_URL` | WebSocket URL | ws://localhost:3000 |
| `VITE_API_URL` | REST API URL | http://localhost:3000/api |
| `VITE_APP_NAME` | Application name | Snake Multiplayer |
| `VITE_PWA_ENABLED` | Enable PWA features | true |

## Screen-Based Navigation

The app uses a screen-based approach instead of React Router:

```typescript
type Screen = 'mainMenu' | 'lobby' | 'game' | 'gameOver' | 'settings';

// Navigate between screens
navigateTo('lobby');
navigateTo('game', { roomId: 'abc123' });
```

### Screens

1. **MainMenuScreen** - Entry point with play/settings options
2. **LobbyScreen** - Room list, create/join rooms
3. **GameScreen** - Active gameplay with Phaser
4. **GameOverScreen** - Results and play again
5. **SettingsScreen** - Game configuration

## Phaser Integration

### EventBus

Communication between React and Phaser:

```typescript
import { EventBus, GameEvents } from './game/EventBus';

// React -> Phaser: Send direction input
EventBus.emit(GameEvents.INPUT_DIRECTION, 'up');

// Phaser -> React: Listen for game events
EventBus.on(GameEvents.GAME_OVER, (result) => {
  // Handle game over
});
```

### PhaserGame Component

```tsx
import { PhaserGame } from './game/PhaserGame';

<PhaserGame
  config={{
    width: 800,
    height: 600,
    gameMode: 'medium',
    collisionMode: 'death'
  }}
  onGameReady={(game) => {
    console.log('Phaser game ready');
  }}
/>
```

### Game Scenes

1. **BootScene** - Initial setup
2. **PreloaderScene** - Asset loading
3. **SnakeGameScene** - Main gameplay

## Colyseus Integration

### Connecting to Server

```typescript
import { colyseusService } from './services/colyseus';

// Join or create room
const room = await colyseusService.joinOrCreate('snake_room', {
  name: playerName,
  gameMode: 'medium',
  collisionMode: 'death'
});

// Listen for state changes
room.onStateChange((state) => {
  // Update game state
});
```

### useColyseus Hook

```typescript
const {
  room,
  state,
  isConnected,
  error,
  joinRoom,
  leaveRoom,
  sendMessage
} = useColyseus();

// Join a room
await joinRoom('snake_room', { name: 'Player1' });

// Send direction
sendMessage('direction', 'up');

// Leave room
leaveRoom();
```

## PWA Features

### Service Worker

Configured via `vite-plugin-pwa`:

```typescript
// vite.config.ts
VitePWA({
  registerType: 'autoUpdate',
  workbox: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
    runtimeCaching: [
      // Cache strategies for API calls
    ]
  }
})
```

### Offline Storage

IndexedDB for offline data:

```typescript
import { offlineStorage } from './services/offlineStorage';

// Save offline scores
await offlineStorage.saveOfflineScore({
  score: 1500,
  date: new Date(),
  gameMode: 'medium'
});

// Get offline scores
const scores = await offlineStorage.getOfflineScores();

// Save settings
await offlineStorage.saveSettings({
  gameMode: 'hard',
  collisionMode: 'death',
  soundEnabled: true
});
```

### Install Prompt

```tsx
import { PWAInstallPrompt } from './components/ui';

<PWAInstallPrompt />
```

## Hooks

### useAuth

```typescript
const {
  user,
  isAuthenticated,
  isLoading,
  login,
  register,
  logout
} = useAuth();

await login(email, password);
await register(username, email, password);
logout();
```

### useOfflineStatus

```typescript
const { isOnline, isOffline } = useOfflineStatus();

if (isOffline) {
  // Show offline indicator
}
```

## UI Components

### Button

```tsx
import { Button } from './components/ui';

<Button variant="primary" size="lg" onClick={handleClick}>
  Play Now
</Button>

<Button variant="ghost" disabled loading>
  Loading...
</Button>
```

Props:
- `variant`: 'primary' | 'secondary' | 'ghost' | 'danger'
- `size`: 'sm' | 'md' | 'lg'
- `fullWidth`: boolean
- `loading`: boolean
- `disabled`: boolean

## Styling

Using CSS Modules for component styles:

```tsx
import styles from './Component.module.css';

<div className={styles.container}>
  <h1 className={styles.title}>Hello</h1>
</div>
```

Global styles in `src/styles/global.css`.

## Controls

### Keyboard
- **Arrow Keys** - Move snake
- **WASD** - Alternative movement
- **ESC** - Pause/Menu

### Touch/Mobile
- **Swipe** - Change direction

## Building

### Development
```bash
pnpm dev
```

### Production Build
```bash
pnpm build
pnpm preview  # Preview production build
```

### Docker
```bash
docker build -f Dockerfile.frontend -t snake-frontend .
docker run -p 80:80 snake-frontend
```

## Testing

```bash
# Run tests
pnpm test

# Run tests with coverage
pnpm test:coverage
```

## Performance Tips

1. **Asset Loading** - All game assets generated at runtime
2. **State Updates** - Use Colyseus patches for minimal updates
3. **Rendering** - Phaser handles game loop efficiently
4. **PWA Caching** - Static assets cached for offline use

## Troubleshooting

### Connection Issues
- Verify backend is running
- Check VITE_SERVER_URL in .env
- Ensure WebSocket port is accessible

### PWA Not Installing
- Must be served over HTTPS (except localhost)
- Manifest must be valid
- Service worker must register successfully

### Game Not Rendering
- Check browser console for errors
- Verify Phaser is initialized
- Check canvas element exists

### Mobile Issues
- Test on actual devices
- Check touch events are registered
- Verify viewport meta tag
