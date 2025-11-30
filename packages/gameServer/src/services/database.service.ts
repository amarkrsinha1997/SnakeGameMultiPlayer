import mongoose, { Schema, Document } from "mongoose";
import { config } from "../config/index.js";

// ==================== User Schema ====================

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  username: string;
  email: string;
  passwordHash: string;
  displayName?: string;
  avatar?: string;
  stats: {
    gamesPlayed: number;
    wins: number;
    losses: number;
    totalScore: number;
    highScore: number;
    eggsEaten: number;
    specialEggsEaten: number;
    kills: number;
    deaths: number;
  };
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      minlength: 3,
      maxlength: 20,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    displayName: {
      type: String,
      maxlength: 30,
    },
    avatar: {
      type: String,
    },
    stats: {
      gamesPlayed: { type: Number, default: 0 },
      wins: { type: Number, default: 0 },
      losses: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
      highScore: { type: Number, default: 0 },
      eggsEaten: { type: Number, default: 0 },
      specialEggsEaten: { type: Number, default: 0 },
      kills: { type: Number, default: 0 },
      deaths: { type: Number, default: 0 },
    },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Indexes
userSchema.index({ "stats.highScore": -1 });
userSchema.index({ "stats.wins": -1 });

export const User = mongoose.model<IUser>("User", userSchema);

// ==================== Game Stats Schema ====================

export interface IPlayerStats {
  userId: string;
  username: string;
  score: number;
  eggsEaten: number;
  specialEggsEaten: number;
  kills: number;
  deaths: number;
  finalLength: number;
  placement: number;
}

export interface IGameStats extends Document {
  roomId: string;
  gameMode: "easy" | "medium" | "hard";
  collisionMode: "death" | "penalty";
  players: IPlayerStats[];
  winnerId?: string;
  duration: number;
  startedAt: Date;
  endedAt: Date;
}

const gameStatsSchema = new Schema<IGameStats>({
  roomId: { type: String, required: true, index: true },
  gameMode: {
    type: String,
    required: true,
    enum: ["easy", "medium", "hard"],
  },
  collisionMode: {
    type: String,
    required: true,
    enum: ["death", "penalty"],
  },
  players: [
    {
      userId: { type: String, required: true },
      username: { type: String, required: true },
      score: { type: Number, required: true },
      eggsEaten: { type: Number, default: 0 },
      specialEggsEaten: { type: Number, default: 0 },
      kills: { type: Number, default: 0 },
      deaths: { type: Number, default: 0 },
      finalLength: { type: Number, default: 0 },
      placement: { type: Number, required: true },
    },
  ],
  winnerId: { type: String },
  duration: { type: Number, required: true },
  startedAt: { type: Date, required: true },
  endedAt: { type: Date, required: true },
});

gameStatsSchema.index({ "players.userId": 1 });
gameStatsSchema.index({ startedAt: -1 });
gameStatsSchema.index({ gameMode: 1, startedAt: -1 });

export const GameStats = mongoose.model<IGameStats>(
  "GameStats",
  gameStatsSchema
);

// ==================== Leaderboard Schema ====================

export interface ILeaderboardEntry extends Document {
  userId: string;
  username: string;
  score: number;
  gameMode: "easy" | "medium" | "hard" | "all";
  achievedAt: Date;
}

const leaderboardSchema = new Schema<ILeaderboardEntry>(
  {
    userId: { type: String, required: true, index: true },
    username: { type: String, required: true },
    score: { type: Number, required: true },
    gameMode: {
      type: String,
      required: true,
      enum: ["easy", "medium", "hard", "all"],
    },
    achievedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

leaderboardSchema.index({ score: -1 });
leaderboardSchema.index({ gameMode: 1, score: -1 });

export const Leaderboard = mongoose.model<ILeaderboardEntry>(
  "Leaderboard",
  leaderboardSchema
);

// ==================== Database Service ====================

class DatabaseService {
  async connect(): Promise<void> {
    try {
      await mongoose.connect(config.mongodbUri);
      console.log("✅ MongoDB connected");

      mongoose.connection.on("error", (err) => {
        console.error("❌ MongoDB error:", err);
      });

      mongoose.connection.on("disconnected", () => {
        console.log("⚠️ MongoDB disconnected");
      });
    } catch (error) {
      console.error("❌ Failed to connect to MongoDB:", error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  }

  // ==================== User Operations ====================

  async createUser(data: {
    username: string;
    email: string;
    passwordHash: string;
    displayName?: string;
  }): Promise<IUser> {
    const user = new User({
      ...data,
      displayName: data.displayName || data.username,
    });
    return await user.save();
  }

  async findUserById(id: string): Promise<IUser | null> {
    return await User.findById(id);
  }

  async findUserByUsername(username: string): Promise<IUser | null> {
    return await User.findOne({ username: username.toLowerCase() });
  }

  async findUserByEmail(email: string): Promise<IUser | null> {
    return await User.findOne({ email: email.toLowerCase() });
  }

  async updateUserStats(
    userId: string,
    statsUpdate: Partial<IUser["stats"]>
  ): Promise<void> {
    const updateObj: Record<string, number> = {};

    for (const [key, value] of Object.entries(statsUpdate)) {
      if (typeof value === "number") {
        updateObj[`stats.${key}`] = value;
      }
    }

    await User.findByIdAndUpdate(userId, {
      $inc: updateObj,
    });
  }

  async updateUserHighScore(userId: string, score: number): Promise<void> {
    await User.findByIdAndUpdate(userId, {
      $max: { "stats.highScore": score },
    });
  }

  async updateLastLogin(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, {
      lastLoginAt: new Date(),
    });
  }

  // ==================== Game Stats Operations ====================

  async saveGameStats(
    stats: Omit<IGameStats, keyof Document>
  ): Promise<IGameStats> {
    const gameStats = new GameStats(stats);
    return await gameStats.save();
  }

  async getPlayerGameHistory(
    userId: string,
    limit: number = 20
  ): Promise<IGameStats[]> {
    return await GameStats.find({ "players.userId": oderId })
      .sort({ startedAt: -1 })
      .limit(limit);
  }

  // ==================== Leaderboard Operations ====================

  async updateLeaderboard(entry: {
    userId: string;
    username: string;
    score: number;
    gameMode: string;
  }): Promise<void> {
    await Leaderboard.findOneAndUpdate(
      { oderId: entry.userId, gameMode: entry.gameMode },
      {
        $max: { score: entry.score },
        username: entry.username,
        achievedAt: new Date(),
      },
      { upsert: true }
    );
  }

  async getTopPlayers(
    gameMode: string = "all",
    limit: number = 100
  ): Promise<ILeaderboardEntry[]> {
    return await Leaderboard.find({ gameMode })
      .sort({ score: -1 })
      .limit(limit);
  }

  async getPlayerRank(
    userId: string,
    gameMode: string = "all"
  ): Promise<number | null> {
    const player = await Leaderboard.findOne({ oderId, gameMode });
    if (!player) return null;

    const rank = await Leaderboard.countDocuments({
      gameMode,
      score: { $gt: player.score },
    });

    return rank + 1;
  }
}

export const databaseService = new DatabaseService();
