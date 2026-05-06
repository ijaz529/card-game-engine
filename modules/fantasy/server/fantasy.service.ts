import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  GameConfig,
  ContestStatus,
  FantasySelection,
  TransactionType,
} from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { ContestEntity, ContestDocument } from './schemas/contest.schema';
import { EntryEntity, EntryDocument } from './schemas/entry.schema';
import { TransactionEntity, TransactionDocument } from '../../ultimate-team/server/schemas/transaction.schema';

@Injectable()
export class FantasyService {
  private readonly logger = new Logger(FantasyService.name);

  constructor(
    @InjectModel(ContestEntity.name)
    private readonly contestModel: Model<ContestDocument>,
    @InjectModel(EntryEntity.name)
    private readonly entryModel: Model<EntryDocument>,
    @InjectModel(TransactionEntity.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Contests ───

  async getContests(
    status?: ContestStatus,
  ): Promise<ContestDocument[]> {
    const filter: Record<string, any> = {};
    if (status) {
      filter.status = status;
    }
    return this.contestModel
      .find(filter)
      .sort({ eventStartTime: 1 })
      .lean() as any;
  }

  async getContest(contestId: string): Promise<ContestDocument> {
    const contest = await this.contestModel.findById(contestId).lean();
    if (!contest) {
      throw new NotFoundException('Contest not found');
    }
    return contest as any;
  }

  // ─── Enter Contest ───

  async enterContest(
    userId: string,
    contestId: string,
  ): Promise<EntryDocument> {
    const contest = await this.contestModel.findById(contestId);
    if (!contest) {
      throw new NotFoundException('Contest not found');
    }

    if (contest.status !== 'open') {
      throw new BadRequestException(`Contest is ${contest.status}, not open for entries`);
    }

    if (contest.entryCount >= contest.maxEntries) {
      throw new BadRequestException('Contest is full');
    }

    // Check for existing entry
    const existing = await this.entryModel.findOne({ contestId, userId });
    if (existing) {
      throw new ConflictException('Already entered this contest');
    }

    // Deduct entry fee
    if (contest.entryFee > 0) {
      const balance = await this.getBalance(userId);
      if (balance < contest.entryFee) {
        throw new BadRequestException(
          `Insufficient balance. Need ${contest.entryFee}, have ${balance}`,
        );
      }

      await this.updateBalance(
        userId,
        -contest.entryFee,
        'fantasy_entry',
        `Entry fee for "${contest.title}"`,
        { contestId },
      );
    }

    // Create entry
    const entry = await this.entryModel.create({
      contestId,
      userId,
      selections: [],
      captainId: null,
      viceCaptainId: null,
      totalPoints: 0,
      rank: null,
      prizeWon: null,
    });

    // Increment entry count
    contest.entryCount += 1;
    await contest.save();

    this.logger.log(`User ${userId} entered contest ${contestId}`);
    return entry as EntryDocument;
  }

  // ─── Team Management ───

  async updateTeam(
    userId: string,
    entryId: string,
    selections: FantasySelection[],
    captainId?: string,
    viceCaptainId?: string,
  ): Promise<EntryDocument> {
    const entry = await this.entryModel.findOne({ _id: entryId, userId });
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }

    // Verify contest is still open
    const contest = await this.contestModel.findById(entry.contestId);
    if (!contest) {
      throw new NotFoundException('Contest not found');
    }

    if (contest.status !== 'open') {
      throw new BadRequestException('Contest is locked, cannot update team');
    }

    // Validate team composition from config
    const fantasyConfig = this.config.fantasy;
    if (!fantasyConfig) {
      throw new BadRequestException('Fantasy config is not defined');
    }

    // Validate team size
    if (selections.length !== fantasyConfig.teamSize) {
      throw new BadRequestException(
        `Team must have exactly ${fantasyConfig.teamSize} selections (got ${selections.length})`,
      );
    }

    // Validate credit budget
    const totalCredits = selections.reduce((sum, s) => sum + s.credits, 0);
    if (totalCredits > fantasyConfig.creditBudget) {
      throw new BadRequestException(
        `Team exceeds credit budget. Max: ${fantasyConfig.creditBudget}, Used: ${totalCredits}`,
      );
    }

    // Validate position requirements
    const positionCounts: Record<string, number> = {};
    for (const s of selections) {
      positionCounts[s.position] = (positionCounts[s.position] ?? 0) + 1;
    }

    for (const [position, req] of Object.entries(fantasyConfig.positionRequirements)) {
      const count = positionCounts[position] ?? 0;
      if (count < req.min) {
        throw new BadRequestException(
          `Need at least ${req.min} ${position} (have ${count})`,
        );
      }
      if (count > req.max) {
        throw new BadRequestException(
          `Maximum ${req.max} ${position} allowed (have ${count})`,
        );
      }
    }

    // Validate maxPerTeam (group entities by a team/source identifier if needed)
    // This is a simplified check — real implementation would group by team
    const entityCounts: Record<string, number> = {};
    for (const s of selections) {
      entityCounts[s.entityId] = (entityCounts[s.entityId] ?? 0) + 1;
    }
    for (const [entityId, count] of Object.entries(entityCounts)) {
      if (count > 1) {
        throw new BadRequestException(`Duplicate selection: ${entityId}`);
      }
    }

    // Validate captain/VC are in selections
    if (captainId) {
      if (!selections.some((s) => s.entityId === captainId)) {
        throw new BadRequestException('Captain must be one of the selected entities');
      }
    }
    if (viceCaptainId) {
      if (!selections.some((s) => s.entityId === viceCaptainId)) {
        throw new BadRequestException('Vice-captain must be one of the selected entities');
      }
    }
    if (captainId && viceCaptainId && captainId === viceCaptainId) {
      throw new BadRequestException('Captain and vice-captain must be different');
    }

    entry.selections = selections;
    entry.captainId = captainId ?? null;
    entry.viceCaptainId = viceCaptainId ?? null;
    await entry.save();

    this.logger.log(`Team updated for entry ${entryId}`);
    return entry as EntryDocument;
  }

  // ─── Points & Settlement ───

  async updatePoints(contestId: string): Promise<void> {
    const contest = await this.contestModel.findById(contestId);
    if (!contest) {
      throw new NotFoundException('Contest not found');
    }

    // Fetch live points from external API
    // This is a placeholder — real implementation calls the configured API provider.
    const livePoints = await this.fetchLivePoints(contest.externalEventId);

    const fantasyConfig = this.config.fantasy;
    const captainMultiplier = fantasyConfig?.captainMultiplier ?? 2;
    const vcMultiplier = fantasyConfig?.viceCaptainMultiplier ?? 1.5;

    // Update all entries
    const entries = await this.entryModel.find({ contestId });

    for (const entry of entries) {
      let totalPoints = 0;
      const updatedSelections = entry.selections.map((selection) => {
        const points = livePoints[selection.entityId] ?? 0;
        let multipliedPoints = points;

        if (entry.captainId === selection.entityId) {
          multipliedPoints = points * captainMultiplier;
        } else if (entry.viceCaptainId === selection.entityId) {
          multipliedPoints = points * vcMultiplier;
        }

        totalPoints += multipliedPoints;
        return { ...selection, points: multipliedPoints };
      });

      entry.selections = updatedSelections;
      entry.totalPoints = Math.round(totalPoints * 100) / 100;
      await entry.save();
    }

    this.logger.log(`Points updated for contest ${contestId} (${entries.length} entries)`);
  }

  async settleContest(contestId: string): Promise<void> {
    const contest = await this.contestModel.findById(contestId);
    if (!contest) {
      throw new NotFoundException('Contest not found');
    }

    if (contest.status === 'settled') {
      throw new BadRequestException('Contest already settled');
    }

    // Get all entries sorted by points
    const entries = await this.entryModel
      .find({ contestId })
      .sort({ totalPoints: -1 });

    if (entries.length === 0) {
      contest.status = 'settled';
      await contest.save();
      return;
    }

    // Assign ranks
    for (let i = 0; i < entries.length; i++) {
      entries[i].rank = i + 1;
    }

    // Determine winners (top N% based on config)
    const fantasyConfig = this.config.fantasy;
    const winnerThreshold = fantasyConfig?.winnerThreshold ?? 0.5;
    const winnerCount = Math.max(1, Math.ceil(entries.length * winnerThreshold));

    // Distribute prize pool among winners (linear distribution)
    const prizePool = contest.prizePool;
    const totalWeights = (winnerCount * (winnerCount + 1)) / 2; // sum of 1..N

    for (let i = 0; i < entries.length; i++) {
      if (i < winnerCount) {
        const weight = winnerCount - i;
        const prize = Math.floor((weight / totalWeights) * prizePool);
        entries[i].prizeWon = prize;

        // Credit prize
        if (prize > 0) {
          await this.updateBalance(
            entries[i].userId,
            prize,
            'fantasy_prize',
            `Fantasy prize — Rank #${i + 1} in "${contest.title}"`,
            { contestId, rank: i + 1 },
          );
        }
      } else {
        entries[i].prizeWon = 0;
      }
      await entries[i].save();
    }

    contest.status = 'settled';
    await contest.save();

    this.logger.log(
      `Contest ${contestId} settled — ${winnerCount} winners, ${prizePool} distributed`,
    );
  }

  // ─── Leaderboard ───

  async getLeaderboard(
    contestId: string,
  ): Promise<EntryDocument[]> {
    return this.entryModel
      .find({ contestId })
      .sort({ totalPoints: -1 })
      .lean() as any;
  }

  // ─── History ───

  async getHistory(userId: string): Promise<EntryDocument[]> {
    return this.entryModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .lean() as any;
  }

  // ─── Helpers ───

  private async getBalance(userId: string): Promise<number> {
    const lastTx = await this.transactionModel
      .findOne({ userId })
      .sort({ createdAt: -1 })
      .select('balanceAfter')
      .lean();
    return lastTx?.balanceAfter ?? 0;
  }

  private async updateBalance(
    userId: string,
    amount: number,
    type: TransactionType,
    description: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const currentBalance = await this.getBalance(userId);
    const newBalance = currentBalance + amount;

    await this.transactionModel.create({
      userId,
      type,
      amount,
      balanceAfter: newBalance,
      description,
      metadata: metadata ?? null,
    });
  }

  /**
   * Placeholder for fetching live points from an external API.
   * Returns a map of entityId -> points.
   */
  private async fetchLivePoints(
    _externalEventId: string,
  ): Promise<Record<string, number>> {
    // TODO: Implement actual API call based on config.fantasy.apiProvider
    //
    // Example for a cricket API:
    //   const response = await fetch(`${apiConfig.baseUrl}/match/${externalEventId}/points`);
    //   return response.json();
    //
    this.logger.warn(
      'Using placeholder live points — implement external API integration',
    );
    return {};
  }
}
