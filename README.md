# 🐍 Snake Game Multiplayer

A real-time multiplayer snake game built with modern web technologies. Players compete against each other to eat eggs, grow their snake, and survive the longest!

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-20+-green.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)

## 🎮 Features

- **Real-time Multiplayer** - Compete with other players in real-time
- **Multiple Game Modes** - Easy, Medium, and Hard difficulty levels
- **Configurable Collision** - Death mode or size reduction penalty
- **8 Egg Types** - Normal, Bonus, Speed Boost, Speed Slow, Growth, Ghost, Shield, Magnet
- **PWA Support** - Install as a native app, works offline
- **Leaderboards** - Track your progress against other players
- **Cross-platform** - Play on desktop or mobile

## 🏗️ Tech Stack

### Frontend (gameUI)
- **React 19** - UI Framework
- **Phaser 3** - Game Engine
- **Vite** - Build Tool
- **TypeScript** - Type Safety
- **PWA** - Progressive Web App

### Backend (gameServer)
- **Node.js** - Runtime
- **Colyseus** - Multiplayer Framework
- **Express** - HTTP Server
- **Redis** - Caching & Real-time Data
- **MongoDB** - Persistent Storage
- **JWT** - Authentication

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- pnpm
- Docker & Docker Compose

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd SnakeGameMultiPlayer

# Install dependencies
pnpm install

# Start infrastructure (Redis & MongoDB)
docker-compose -f docker/docker-compose.dev.yml up -d

# Configure environment
cp packages/gameServer/.env.example packages/gameServer/.env
cp packages/gameUI/.env.example packages/gameUI/.env
```

### Development

```bash
# Start backend (Terminal 1)
cd packages/gameServer
pnpm dev

# Start frontend (Terminal 2)
cd packages/gameUI
pnpm dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

### Production

```bash
# Build and start with Docker
docker-compose -f docker/docker-compose.yml up -d
```

## 📁 Project Structure

```
SnakeGameMultiPlayer/
├── packages/
│   ├── gameServer/          # Backend
│   │   ├── src/
│   │   │   ├── config/      # Configuration
│   │   │   ├── services/    # Business logic
│   │   │   ├── rooms/       # Colyseus rooms
│   │   │   └── index.ts     # Entry point
│   │   └── package.json
│   │
│   └── gameUI/              # Frontend
│       ├── src/
│       │   ├── components/  # React components
│       │   ├── game/        # Phaser game
│       │   ├── hooks/       # Custom hooks
│       │   ├── services/    # API services
│       │   └── App.tsx      # Main app
│       └── package.json
│
├── docs/                    # Documentation
│   ├── architecture.md
│   ├── api-reference.md
│   ├── development-guide.md
│   └── release-notes.md
│
├── .github/instructions/    # Development instructions
│   ├── backend-instructions.md
│   └── frontend-instructions.md
│
├── docker/                  # Docker configuration
│   ├── docker-compose.yml
│   └── docker-compose.dev.yml
└── package.json             # Root package
```

## 🎯 Game Controls

### Desktop
- **Arrow Keys** or **WASD** - Move snake
- **ESC** - Pause/Menu

### Mobile
- **Swipe** - Change direction

## 🥚 Egg Types

| Type | Color | Points | Effect |
|------|-------|--------|--------|
| Normal | 🔴 Red | 10 | Grow by 1 |
| Bonus | 🟡 Gold | 50 | Extra points |
| Speed Boost | 🟢 Green | 15 | Faster movement |
| Speed Slow | 🔵 Blue | 15 | Easier control |
| Growth | 🟣 Purple | 20 | Grow by 3 |
| Ghost | ⚪ Gray | 25 | Pass through snakes |
| Shield | 🔵 Cyan | 30 | Survive one hit |
| Magnet | 🩷 Pink | 35 | Attract eggs |

## 📖 Documentation

- [Architecture](./docs/architecture.md) - System design and data flow
- [API Reference](./docs/api-reference.md) - REST and WebSocket APIs
- [Development Guide](./docs/development-guide.md) - Setup and workflow
- [Release Notes](./docs/release-notes.md) - Version history

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Colyseus](https://colyseus.io/) - Multiplayer game framework
- [Phaser](https://phaser.io/) - Game engine
- [React](https://reactjs.org/) - UI library
- [Vite](https://vitejs.dev/) - Build tool
