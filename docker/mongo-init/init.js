// MongoDB initialization script
// This script runs when the MongoDB container is first created

db = db.getSiblingDB("snakegame");

// Create collections with validation
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["username", "email", "passwordHash", "createdAt"],
      properties: {
        username: {
          bsonType: "string",
          minLength: 3,
          maxLength: 20,
          description: "Username must be between 3-20 characters",
        },
        email: {
          bsonType: "string",
          pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$",
          description: "Must be a valid email address",
        },
        passwordHash: {
          bsonType: "string",
          description: "Hashed password",
        },
        displayName: {
          bsonType: "string",
          maxLength: 30,
        },
        avatar: {
          bsonType: "string",
        },
        stats: {
          bsonType: "object",
          properties: {
            gamesPlayed: { bsonType: "int" },
            wins: { bsonType: "int" },
            losses: { bsonType: "int" },
            totalScore: { bsonType: "int" },
            highScore: { bsonType: "int" },
            eggsEaten: { bsonType: "int" },
            specialEggsEaten: { bsonType: "int" },
            kills: { bsonType: "int" },
            deaths: { bsonType: "int" },
          },
        },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" },
        lastLoginAt: { bsonType: "date" },
      },
    },
  },
});

db.createCollection("gameStats", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["roomId", "players", "startedAt"],
      properties: {
        roomId: { bsonType: "string" },
        gameMode: {
          bsonType: "string",
          enum: ["easy", "medium", "hard"],
        },
        players: {
          bsonType: "array",
          items: {
            bsonType: "object",
            properties: {
              oderId: { bsonType: "string" },
              score: { bsonType: "int" },
              eggsEaten: { bsonType: "int" },
              specialEggsEaten: { bsonType: "int" },
              kills: { bsonType: "int" },
              deaths: { bsonType: "int" },
              finalLength: { bsonType: "int" },
              placement: { bsonType: "int" },
            },
          },
        },
        winnerId: { bsonType: "string" },
        duration: { bsonType: "int" },
        startedAt: { bsonType: "date" },
        endedAt: { bsonType: "date" },
      },
    },
  },
});

db.createCollection("leaderboard");

// Create indexes
db.users.createIndex({ username: 1 }, { unique: true });
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ "stats.highScore": -1 });
db.users.createIndex({ "stats.wins": -1 });
db.users.createIndex({ createdAt: -1 });

db.gameStats.createIndex({ roomId: 1 });
db.gameStats.createIndex({ "players.userId": 1 });
db.gameStats.createIndex({ startedAt: -1 });
db.gameStats.createIndex({ gameMode: 1, startedAt: -1 });

db.leaderboard.createIndex({ score: -1 });
db.leaderboard.createIndex({ oderId: 1 });
db.leaderboard.createIndex({ gameMode: 1, score: -1 });
db.leaderboard.createIndex({ createdAt: -1 }, { expireAfterSeconds: 2592000 }); // 30 days TTL

print("MongoDB initialization completed!");
