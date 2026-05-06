import {
  Injectable,
  Inject,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { v4 as uuid } from 'uuid';
import { GameConfig, AuthUser } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { User, UserDocument } from './schemas/user.schema';
import { SignUpDto, SignInDto, AuthResponse, TokenPair } from '../types';

const SALT_ROUNDS = 12;
const REFRESH_TOKEN_EXPIRY = '30d';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
    private readonly jwtService: JwtService,
  ) {}

  // ─── Email/Password ───

  async signUp(dto: SignUpDto): Promise<AuthResponse> {
    const existing = await this.userModel.findOne({
      $or: [{ email: dto.email.toLowerCase() }, { username: dto.username }],
    });

    if (existing) {
      throw new ConflictException(
        existing.email === dto.email.toLowerCase()
          ? 'Email already registered'
          : 'Username already taken',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, SALT_ROUNDS);

    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      username: dto.username,
      passwordHash,
      lastLoginAt: new Date(),
    });

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return { user: this.toAuthUser(user), tokens };
  }

  async signIn(dto: SignInDto): Promise<AuthResponse> {
    const user = await this.userModel.findOne({ email: dto.email.toLowerCase() });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return { user: this.toAuthUser(user), tokens };
  }

  // ─── Social Auth ───

  async signInWithGoogle(idToken: string): Promise<AuthResponse> {
    // In production, verify the Google ID token via googleapis
    // For the framework, we accept a decoded payload structure
    const payload = this.decodeGoogleToken(idToken);
    if (!payload?.email || !payload?.sub) {
      throw new BadRequestException('Invalid Google token');
    }

    let user = await this.userModel.findOne({ googleId: payload.sub });

    if (!user) {
      // Check if email exists without Google link
      user = await this.userModel.findOne({ email: payload.email.toLowerCase() });
      if (user) {
        user.googleId = payload.sub;
        await user.save();
      } else {
        user = await this.userModel.create({
          email: payload.email.toLowerCase(),
          username: payload.name || payload.email.split('@')[0],
          googleId: payload.sub,
          lastLoginAt: new Date(),
        });
      }
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return { user: this.toAuthUser(user), tokens };
  }

  async signInWithApple(identityToken: string): Promise<AuthResponse> {
    // In production, verify the Apple identity token via Apple's JWKS
    const payload = this.decodeAppleToken(identityToken);
    if (!payload?.sub) {
      throw new BadRequestException('Invalid Apple token');
    }

    let user = await this.userModel.findOne({ appleId: payload.sub });

    if (!user) {
      if (payload.email) {
        user = await this.userModel.findOne({ email: payload.email.toLowerCase() });
        if (user) {
          user.appleId = payload.sub;
          await user.save();
        }
      }

      if (!user) {
        user = await this.userModel.create({
          email: payload.email?.toLowerCase() || `${payload.sub}@apple.private`,
          username: payload.email?.split('@')[0] || `user_${uuid().slice(0, 8)}`,
          appleId: payload.sub,
          lastLoginAt: new Date(),
        });
      }
    }

    user.lastLoginAt = new Date();
    await user.save();

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return { user: this.toAuthUser(user), tokens };
  }

  // ─── Guest Auth ───

  async guestSignIn(): Promise<AuthResponse> {
    if (!this.config.auth.guestAuth) {
      throw new BadRequestException('Guest accounts are not enabled');
    }

    const guestId = uuid().slice(0, 8);
    const user = await this.userModel.create({
      email: `guest_${guestId}@guest.local`,
      username: `Guest_${guestId}`,
      isGuest: true,
      lastLoginAt: new Date(),
    });

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return { user: this.toAuthUser(user), tokens };
  }

  // ─── Token Management ───

  async refreshToken(refreshToken: string): Promise<TokenPair> {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userModel.findById(payload.sub);
    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const valid = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!valid) {
      throw new UnauthorizedException('Refresh token revoked');
    }

    const tokens = await this.generateTokens(user);
    await this.storeRefreshHash(user, tokens.refreshToken);

    return tokens;
  }

  async signOut(userId: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, { refreshTokenHash: null });
  }

  // ─── Profile ───

  async getProfile(userId: string): Promise<AuthUser> {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    return this.toAuthUser(user);
  }

  // ─── Account Deletion ───

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    await this.userModel.findByIdAndDelete(userId);
  }

  // ─── Helpers ───

  private async generateTokens(user: UserDocument): Promise<TokenPair> {
    const payload = { sub: user._id.toString(), email: user.email, username: user.username };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload),
      this.jwtService.signAsync(payload, { expiresIn: REFRESH_TOKEN_EXPIRY }),
    ]);

    return { accessToken, refreshToken };
  }

  private async storeRefreshHash(user: UserDocument, refreshToken: string): Promise<void> {
    const hash = await bcrypt.hash(refreshToken, SALT_ROUNDS);
    await this.userModel.findByIdAndUpdate(user._id, { refreshTokenHash: hash });
  }

  private toAuthUser(user: UserDocument): AuthUser {
    return {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      avatarId: user.avatarId ?? undefined,
      isGuest: user.isGuest,
      gameData: user.gameData ?? {},
      createdAt: user.createdAt,
    };
  }

  /**
   * Decode a Google ID token. In production, use google-auth-library to verify.
   * This is a placeholder that decodes the JWT payload without verification.
   */
  private decodeGoogleToken(idToken: string): Record<string, any> | null {
    try {
      const parts = idToken.split('.');
      if (parts.length !== 3) return null;
      return JSON.parse(Buffer.from(parts[1], 'base64').toString());
    } catch {
      return null;
    }
  }

  /**
   * Decode an Apple identity token. In production, verify against Apple's JWKS.
   * This is a placeholder that decodes the JWT payload without verification.
   */
  private decodeAppleToken(identityToken: string): Record<string, any> | null {
    try {
      const parts = identityToken.split('.');
      if (parts.length !== 3) return null;
      return JSON.parse(Buffer.from(parts[1], 'base64').toString());
    } catch {
      return null;
    }
  }
}
