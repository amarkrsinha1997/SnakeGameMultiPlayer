import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { config } from "../config/index.js";
import { databaseService, IUser } from "./database.service.js";
import { redisService } from "./redis.service.js";

/**
 * Authentication Service
 *
 * Handles JWT-based authentication with Redis session management.
 */

export interface TokenPayload {
  userId: string;
  username: string;
  iat?: number;
  exp?: number;
}

export interface AuthResult {
  success: boolean;
  message?: string;
  user?: {
    id: string;
    username: string;
    displayName: string;
    email: string;
    stats: IUser["stats"];
  };
  token?: string;
}

class AuthService {
  private readonly SALT_ROUNDS = 12;

  // ==================== Registration ====================

  async register(data: {
    username: string;
    email: string;
    password: string;
    displayName?: string;
  }): Promise<AuthResult> {
    try {
      // Check if username exists
      const existingUsername = await databaseService.findUserByUsername(
        data.username
      );
      if (existingUsername) {
        return { success: false, message: "Username already taken" };
      }

      // Check if email exists
      const existingEmail = await databaseService.findUserByEmail(data.email);
      if (existingEmail) {
        return { success: false, message: "Email already registered" };
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, this.SALT_ROUNDS);

      // Create user
      const user = await databaseService.createUser({
        username: data.username,
        email: data.email,
        passwordHash,
        displayName: data.displayName,
      });

      // Generate token
      const token = this.generateToken(user);

      // Cache user and create session
      await this.createSession(user, token);

      return {
        success: true,
        user: this.sanitizeUser(user),
        token,
      };
    } catch (error) {
      console.error("Registration error:", error);
      return { success: false, message: "Registration failed" };
    }
  }

  // ==================== Login ====================

  async login(data: {
    username: string;
    password: string;
  }): Promise<AuthResult> {
    try {
      // Find user by username or email
      let user = await databaseService.findUserByUsername(data.username);
      if (!user) {
        user = await databaseService.findUserByEmail(data.username);
      }

      if (!user) {
        return { success: false, message: "Invalid credentials" };
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(
        data.password,
        user.passwordHash
      );
      if (!isValidPassword) {
        return { success: false, message: "Invalid credentials" };
      }

      // Generate token
      const token = this.generateToken(user);

      // Update last login
      await databaseService.updateLastLogin(user._id.toString());

      // Cache user and create session
      await this.createSession(user, token);

      return {
        success: true,
        user: this.sanitizeUser(user),
        token,
      };
    } catch (error) {
      console.error("Login error:", error);
      return { success: false, message: "Login failed" };
    }
  }

  // ==================== Token Verification ====================

  async verifyToken(token: string): Promise<AuthResult> {
    try {
      const payload = jwt.verify(token, config.jwtSecret) as TokenPayload;

      // Check session in Redis
      const session = await redisService.getSession(payload.userId);
      if (!session) {
        return { success: false, message: "Session expired" };
      }

      // Try to get user from cache
      let userData = await redisService.getCachedUser(payload.userId);

      if (!userData) {
        // Fetch from database
        const user = await databaseService.findUserById(payload.userId);
        if (!user) {
          return { success: false, message: "User not found" };
        }
        userData = this.sanitizeUser(user);
        await redisService.cacheUser(payload.userId, userData);
      }

      // Extend session
      await redisService.extendSession(payload.userId);

      return {
        success: true,
        user: userData as AuthResult["user"],
        token,
      };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        return { success: false, message: "Token expired" };
      }
      if (error instanceof jwt.JsonWebTokenError) {
        return { success: false, message: "Invalid token" };
      }
      console.error("Token verification error:", error);
      return { success: false, message: "Authentication failed" };
    }
  }

  // ==================== Logout ====================

  async logout(userId: string): Promise<void> {
    await redisService.deleteSession(userId);
    await redisService.invalidateUserCache(userId);
  }

  // ==================== Guest Login ====================

  async createGuestSession(): Promise<AuthResult> {
    const guestId = `guest_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    const guestUsername = `Guest_${Math.random().toString(36).substr(2, 6)}`;

    const guestUser = {
      id: guestId,
      username: guestUsername,
      displayName: guestUsername,
      email: "",
      isGuest: true,
      stats: {
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        totalScore: 0,
        highScore: 0,
        eggsEaten: 0,
        specialEggsEaten: 0,
        kills: 0,
        deaths: 0,
      },
    };

    const token = jwt.sign(
      { userId: guestId, username: guestUsername, isGuest: true },
      config.jwtSecret,
      { expiresIn: "24h" }
    );

    await redisService.setSession(guestId, {
      ...guestUser,
      token,
      createdAt: Date.now(),
    });
    await redisService.cacheUser(guestId, guestUser);

    return {
      success: true,
      user: guestUser,
      token,
    };
  }

  // ==================== Refresh User Data ====================

  async refreshUserData(userId: string): Promise<AuthResult["user"] | null> {
    const user = await databaseService.findUserById(userId);
    if (!user) return null;

    const userData = this.sanitizeUser(user);
    await redisService.cacheUser(userId, userData);

    return userData;
  }

  // ==================== Helper Methods ====================

  private generateToken(user: IUser): string {
    const payload: TokenPayload = {
      userId: user._id.toString(),
      username: user.username,
    };

    return jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });
  }

  private async createSession(user: IUser, token: string): Promise<void> {
    const sessionData = {
      userId: user._id.toString(),
      username: user.username,
      token,
      createdAt: Date.now(),
    };

    await redisService.setSession(user._id.toString(), sessionData);
    await redisService.cacheUser(user._id.toString(), this.sanitizeUser(user));
  }

  private sanitizeUser(user: IUser): AuthResult["user"] {
    return {
      id: user._id.toString(),
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      stats: user.stats,
    };
  }

  // ==================== Password Management ====================

  async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string
  ): Promise<AuthResult> {
    try {
      const user = await databaseService.findUserById(userId);
      if (!user) {
        return { success: false, message: "User not found" };
      }

      const isValidPassword = await bcrypt.compare(
        oldPassword,
        user.passwordHash
      );
      if (!isValidPassword) {
        return { success: false, message: "Current password is incorrect" };
      }

      const newPasswordHash = await bcrypt.hash(newPassword, this.SALT_ROUNDS);
      user.passwordHash = newPasswordHash;
      await user.save();

      // Invalidate all sessions
      await redisService.deleteSession(userId);

      return { success: true, message: "Password changed successfully" };
    } catch (error) {
      console.error("Change password error:", error);
      return { success: false, message: "Failed to change password" };
    }
  }
}

export const authService = new AuthService();
