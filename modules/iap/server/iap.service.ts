import {
  Injectable,
  Inject,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig, CoinBundle, TransactionType } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { TransactionEntity, TransactionDocument } from '../../ultimate-team/server/schemas/transaction.schema';

interface IAPTransaction {
  id: string;
  userId: string;
  productId: string;
  originalTransactionId: string;
  coinsAwarded: number;
  receiptValidated: boolean;
  createdAt: Date;
}

interface IAPTransactionDocument extends IAPTransaction, Document {}

@Injectable()
export class IAPService {
  private readonly logger = new Logger(IAPService.name);

  /** Track processed transaction IDs for deduplication */
  private readonly processedTransactions = new Set<string>();

  constructor(
    @InjectModel(TransactionEntity.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  // ─── Receipt Verification ───

  async verifyReceipt(
    userId: string,
    receiptData: string,
    productId: string,
  ): Promise<{ coins: number; balance: number; transactionId: string }> {
    // Find the matching bundle from config
    const bundles = this.config.coinBundles ?? [];
    const bundle = bundles.find((b) => b.productId === productId);
    if (!bundle) {
      throw new BadRequestException(`Unknown product ID: ${productId}`);
    }

    // Validate receipt with App Store Server API
    // In production, replace this with actual Apple/Google receipt validation.
    const validationResult = await this.validateWithStore(receiptData, productId);

    if (!validationResult.valid) {
      throw new BadRequestException('Receipt validation failed');
    }

    // Deduplication by originalTransactionId
    const originalTransactionId = validationResult.originalTransactionId;
    if (this.processedTransactions.has(originalTransactionId)) {
      throw new ConflictException('Transaction already processed');
    }

    // Check database for duplicate
    const existingTx = await this.transactionModel.findOne({
      userId,
      type: 'iap_purchase' as TransactionType,
      'metadata.originalTransactionId': originalTransactionId,
    });

    if (existingTx) {
      throw new ConflictException('Transaction already processed');
    }

    // Calculate coins with bonus
    const bonusMultiplier = 1 + (bundle.bonusPercent ?? 0) / 100;
    const totalCoins = Math.floor(bundle.coins * bonusMultiplier);

    // Credit coins
    const currentBalance = await this.getBalance(userId);
    const newBalance = currentBalance + totalCoins;

    const transaction = await this.transactionModel.create({
      userId,
      type: 'iap_purchase' as TransactionType,
      amount: totalCoins,
      balanceAfter: newBalance,
      description: `Purchased ${bundle.name} — ${totalCoins} coins`,
      metadata: {
        productId,
        originalTransactionId,
        bundleName: bundle.name,
        baseCoins: bundle.coins,
        bonusPercent: bundle.bonusPercent ?? 0,
      },
    });

    // Mark as processed
    this.processedTransactions.add(originalTransactionId);

    this.logger.log(
      `IAP verified: ${userId} purchased ${bundle.name} (${totalCoins} coins)`,
    );

    return {
      coins: totalCoins,
      balance: newBalance,
      transactionId: (transaction as any).id ?? (transaction as any)._id?.toString(),
    };
  }

  // ─── Transaction History ───

  async getTransactionHistory(
    userId: string,
  ): Promise<TransactionDocument[]> {
    return this.transactionModel
      .find({
        userId,
        type: { $in: ['iap_purchase', 'iap_refund'] as TransactionType[] },
      })
      .sort({ createdAt: -1 })
      .lean() as any;
  }

  // ─── Refunds ───

  async handleRefund(
    userId: string,
    transactionId: string,
  ): Promise<{ balance: number }> {
    const originalTx = await this.transactionModel.findOne({
      _id: transactionId,
      userId,
      type: 'iap_purchase' as TransactionType,
    });

    if (!originalTx) {
      throw new BadRequestException('Original purchase transaction not found');
    }

    const refundAmount = -originalTx.amount; // Negative to deduct
    const currentBalance = await this.getBalance(userId);
    const newBalance = currentBalance + refundAmount; // Allow negative balance

    await this.transactionModel.create({
      userId,
      type: 'iap_refund' as TransactionType,
      amount: refundAmount,
      balanceAfter: newBalance,
      description: `Refund for ${originalTx.description}`,
      metadata: {
        originalTransactionId: transactionId,
        refundedAmount: originalTx.amount,
      },
    });

    this.logger.log(
      `IAP refunded: ${userId} — ${originalTx.amount} coins deducted`,
    );

    return { balance: newBalance };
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

  /**
   * Placeholder for App Store Server API validation.
   * Replace with actual implementation for production use.
   */
  private async validateWithStore(
    _receiptData: string,
    _productId: string,
  ): Promise<{ valid: boolean; originalTransactionId: string }> {
    // TODO: Implement actual Apple App Store Server API v2 or
    // Google Play Developer API validation.
    //
    // For Apple:
    //   POST https://api.storekit.itunes.apple.com/inApps/v1/transactions
    //   Validate JWS signed transaction
    //
    // For Google:
    //   Use androidpublisher.purchases.products.get
    //
    // This placeholder always validates and generates a unique transaction ID.
    return {
      valid: true,
      originalTransactionId: `iap_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    };
  }
}
