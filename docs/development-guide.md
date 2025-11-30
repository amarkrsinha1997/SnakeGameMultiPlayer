# Snake Game Multiplayer - Development Guide

## Prerequisites

- **Node.js** 20.x or higher
- **pnpm** 8.x or higher
- **Docker** & **Docker Compose**
- **Git**

## Quick Start

### 1. Clone and Setup

```bash
# Clone repository
git clone <repository-url>
cd SnakeGameMultiPlayer

# Install dependencies
pnpm install
```

### 2. Start Infrastructure

```bash
# Start Redis and MongoDB
docker-compose -f docker/docker-compose.dev.yml up -d
```

### 3. Configure Environment

```bash
# Backend
cp packages/gameServer/.env.example packages/gameServer/.env

# Frontend
cp packages/gameUI/.env.example packages/gameUI/.env
```

### 4. Start Development Servers

```bash
# Terminal 1 - Backend
cd packages/gameServer
pnpm dev

# Terminal 2 - Frontend
cd packages/gameUI
pnpm dev
```

### 5. Open Browser

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

## Project Structure

```
SnakeGameMultiPlayer/
├── packages/
│   ├── gameServer/          # Backend (Colyseus + Express)
│   │   ├── src/
│   │   │   ├── config/      # Configuration
│   │   │   ├── services/    # Business logic
│   │   │   ├── rooms/       # Colyseus rooms
│   │   │   └── index.ts     # Entry point
│   │   └── package.json
│   │
│   └── gameUI/              # Frontend (React + Phaser)
│       ├── src/
│       │   ├── components/  # React components
│       │   ├── game/        # Phaser game
│       │   ├── hooks/       # Custom hooks
│       │   ├── services/    # API services
│       │   └── App.tsx      # Main app
│       └── package.json
│
├── docs/                    # Documentation
├── .github/                 # GitHub config & instructions
├── docker-compose.yml       # Production Docker
├── docker-compose.dev.yml   # Development Docker
└── package.json             # Root package
```

## Development Workflow

### Adding New Features

1. **Create a branch**
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make changes**
   - Follow existing code patterns
   - Add TypeScript types
   - Update tests if applicable

3. **Test locally**
   ```bash
   pnpm dev
   ```

4. **Commit with descriptive message**
   ```bash
   git commit -m "feat: add new feature description"
   ```

5. **Push and create PR**
   ```bash
   git push origin feature/my-feature
   ```

### Commit Message Convention

```
type(scope): description

Types:
- feat: New feature
- fix: Bug fix
- docs: Documentation
- style: Formatting
- refactor: Code restructure
- test: Tests
- chore: Maintenance
```

## Backend Development

### Adding a New Service

1. Create service file in `src/services/`:
```typescript
// src/services/myService.ts
export class MyService {
  async doSomething(): Promise<void> {
    // Implementation
  }
}

export const myService = new MyService();
```

2. Export from `src/services/index.ts`:
```typescript
export { myService } from './myService';
```

### Adding a New Room

1. Create room in `src/rooms/`:
```typescript
// src/rooms/MyRoom.ts
import { Room, Client } from 'colyseus';

export class MyRoom extends Room {
  onCreate(options: any) {
    // Setup
  }
  
  onJoin(client: Client, options: any) {
    // Handle join
  }
  
  onLeave(client: Client) {
    // Handle leave
  }
}
```

2. Register in `src/index.ts`:
```typescript
gameServer.define('my_room', MyRoom);
```

### Adding New Schemas

```typescript
// src/rooms/schemas/MySchema.ts
import { Schema, type } from '@colyseus/schema';

export class MySchema extends Schema {
  @type('string') name: string = '';
  @type('number') value: number = 0;
}
```

## Frontend Development

### Adding a New Screen

1. Create screen component:
```tsx
// src/components/screens/MyScreen.tsx
import type { Screen } from '../../App';
import styles from './MyScreen.module.css';

interface MyScreenProps {
  navigateTo: (screen: Screen) => void;
}

export function MyScreen({ navigateTo }: MyScreenProps) {
  return (
    <div className={styles.container}>
      <h1>My Screen</h1>
    </div>
  );
}
```

2. Create CSS module:
```css
/* src/components/screens/MyScreen.module.css */
.container {
  min-height: 100vh;
  padding: 1rem;
}
```

3. Export from index:
```typescript
// src/components/screens/index.ts
export { MyScreen } from './MyScreen';
```

4. Add to App.tsx routing

### Adding a New Hook

```typescript
// src/hooks/useMyHook.ts
import { useState, useEffect } from 'react';

export function useMyHook() {
  const [value, setValue] = useState(null);
  
  useEffect(() => {
    // Side effects
  }, []);
  
  return { value, setValue };
}
```

### Adding Phaser Scenes

```typescript
// src/game/scenes/MyScene.ts
import Phaser from 'phaser';
import { EventBus, GameEvents } from '../EventBus';

export class MyScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MyScene' });
  }
  
  preload() {
    // Load assets
  }
  
  create() {
    // Setup scene
    EventBus.emit(GameEvents.SCENE_READY, 'MyScene');
  }
  
  update() {
    // Game loop
  }
}
```

## Testing

### Backend Tests

```bash
cd packages/gameServer
pnpm test
```

### Frontend Tests

```bash
cd packages/gameUI
pnpm test
```

### E2E Tests

```bash
pnpm test:e2e
```

## Debugging

### Backend Debugging

1. Add debug logging:
```typescript
console.log('[DEBUG]', data);
```

2. Use VS Code debugger:
   - Set breakpoints
   - Run "Debug Server" configuration

3. Check Colyseus monitor:
   - http://localhost:3000/colyseus

### Frontend Debugging

1. React DevTools
2. Browser DevTools (Console, Network)
3. Phaser debug mode:
```typescript
// In game config
physics: {
  default: 'arcade',
  arcade: {
    debug: true  // Enable physics debug
  }
}
```

## Common Issues

### Redis Connection Failed
```bash
# Check if Redis is running
docker ps | grep redis

# Restart Redis
docker-compose -f docker-compose.dev.yml restart redis
```

### MongoDB Connection Failed
```bash
# Check if MongoDB is running
docker ps | grep mongo

# View MongoDB logs
docker-compose -f docker-compose.dev.yml logs mongo
```

### WebSocket Connection Issues
- Check CORS settings
- Verify WebSocket URL matches server
- Check browser console for errors

### PWA Not Updating
```bash
# Clear service worker
# In browser DevTools > Application > Service Workers > Unregister
```

## Performance Profiling

### Backend
```bash
# CPU profiling
node --prof dist/index.js

# Memory profiling
node --inspect dist/index.js
```

### Frontend
- React Profiler (DevTools)
- Phaser debug overlay
- Lighthouse audit

## Building for Production

### Backend
```bash
cd packages/gameServer
pnpm build
```

### Frontend
```bash
cd packages/gameUI
pnpm build
```

### Docker Build
```bash
# Build all
docker-compose build

# Build specific service
docker-compose build gameServer
docker-compose build gameUI
```

## Deployment Checklist

- [ ] Environment variables configured
- [ ] Database migrations run
- [ ] Redis cleared/migrated
- [ ] Assets optimized
- [ ] SSL certificates valid
- [ ] Health checks passing
- [ ] Monitoring enabled
- [ ] Backups configured
