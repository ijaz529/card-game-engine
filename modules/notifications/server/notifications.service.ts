import {
  Injectable,
  Inject,
  Logger,
} from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';

interface DeviceRegistration {
  userId: string;
  fcmToken: string;
  registeredAt: Date;
}

interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  /** In-memory device token storage. In production, use a database collection. */
  private readonly devices = new Map<string, DeviceRegistration>();

  constructor(
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Device Registration ───

  registerDevice(userId: string, fcmToken: string): void {
    this.devices.set(userId, {
      userId,
      fcmToken,
      registeredAt: new Date(),
    });
    this.logger.log(`Device registered for user ${userId}`);
  }

  unregisterDevice(userId: string): void {
    this.devices.delete(userId);
    this.logger.log(`Device unregistered for user ${userId}`);
  }

  // ─── Send Notifications ───

  async sendNotification(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<boolean> {
    const device = this.devices.get(userId);
    if (!device) {
      this.logger.warn(`No device registered for user ${userId}`);
      return false;
    }

    return this.sendFCM(device.fcmToken, { title, body, data });
  }

  async sendToMultiple(
    userIds: string[],
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;

    const promises = userIds.map(async (userId) => {
      const success = await this.sendNotification(userId, title, body, data);
      if (success) {
        sent++;
      } else {
        failed++;
      }
    });

    await Promise.all(promises);

    this.logger.log(
      `Batch notification: ${sent} sent, ${failed} failed (${userIds.length} total)`,
    );

    return { sent, failed };
  }

  // ─── Pre-built Notifications ───

  async notifyFriendRequest(
    userId: string,
    fromUsername: string,
  ): Promise<boolean> {
    const events = this.config.notifications?.events;
    if (!events?.friendRequest) return false;

    return this.sendNotification(
      userId,
      'Friend Request',
      `${fromUsername} wants to be your friend!`,
      { type: 'friend_request', fromUsername },
    );
  }

  async notifyGameInvite(
    userId: string,
    fromUsername: string,
    code: string,
  ): Promise<boolean> {
    const events = this.config.notifications?.events;
    if (!events?.gameInvite) return false;

    return this.sendNotification(
      userId,
      'Game Invite',
      `${fromUsername} invited you to a match! Code: ${code}`,
      { type: 'game_invite', fromUsername, code },
    );
  }

  async notifyTournamentMatch(
    userId: string,
    tournamentId: string,
  ): Promise<boolean> {
    const events = this.config.notifications?.events;
    if (!events?.tournamentMatch) return false;

    return this.sendNotification(
      userId,
      'Tournament Match Ready',
      'Your tournament match is ready to play!',
      { type: 'tournament_match', tournamentId },
    );
  }

  async notifyMatchResult(
    userId: string,
    result: 'win' | 'loss' | 'draw',
    opponentUsername: string,
  ): Promise<boolean> {
    const events = this.config.notifications?.events;
    if (!events?.matchResult) return false;

    const messages: Record<string, string> = {
      win: `You defeated ${opponentUsername}!`,
      loss: `${opponentUsername} won the match.`,
      draw: `Your match against ${opponentUsername} ended in a draw.`,
    };

    return this.sendNotification(
      userId,
      'Match Result',
      messages[result],
      { type: 'match_result', result, opponentUsername },
    );
  }

  async notifyDailyReminder(userId: string): Promise<boolean> {
    const events = this.config.notifications?.events;
    if (!events?.dailyReminder) return false;

    return this.sendNotification(
      userId,
      'Daily Reward',
      "Don't forget to claim your daily reward!",
      { type: 'daily_reminder' },
    );
  }

  // ─── FCM Integration ───

  /**
   * Placeholder FCM send implementation.
   * Replace with actual Firebase Admin SDK integration.
   *
   * In production:
   *   import * as admin from 'firebase-admin';
   *   admin.messaging().send({ token, notification: { title, body }, data });
   */
  private async sendFCM(
    fcmToken: string,
    payload: NotificationPayload,
  ): Promise<boolean> {
    try {
      // TODO: Replace with actual Firebase Admin SDK call:
      //
      // const message: admin.messaging.Message = {
      //   token: fcmToken,
      //   notification: {
      //     title: payload.title,
      //     body: payload.body,
      //   },
      //   data: payload.data,
      // };
      // await admin.messaging().send(message);

      this.logger.debug(
        `[FCM Placeholder] Sending to ${fcmToken.slice(0, 8)}...: "${payload.title}"`,
      );

      return true;
    } catch (error: any) {
      this.logger.error(`FCM send failed: ${error.message}`);
      return false;
    }
  }
}
