import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';

import { RefreshToken } from './entities/refresh-token.entity';

@Injectable()
export class TokensService {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
    private readonly configService: ConfigService
  ) {}

  async issueRefreshToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const rawToken = randomUUID();
    const ttl = this.configService.get<string>('auth.jwtRefreshTtl', '7d');
    const expiresAt = this.resolveExpiry(ttl);
    const tokenHash = this.hashToken(rawToken);

    await this.refreshTokensRepository.save(
      this.refreshTokensRepository.create({ userId, tokenHash, expiresAt })
    );

    return { token: rawToken, expiresAt };
  }

  async revokeRefreshToken(token: string): Promise<void> {
    const tokenHash = this.hashToken(token);
    await this.refreshTokensRepository.delete({ tokenHash });
  }

  async validateRefreshToken(token: string): Promise<RefreshToken | null> {
    const tokenHash = this.hashToken(token);
    const storedToken = await this.refreshTokensRepository.findOne({
      where: { tokenHash }
    });

    if (!storedToken) {
      return null;
    }

    if (storedToken.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokensRepository.delete({ id: storedToken.id });
      return null;
    }

    return storedToken;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private resolveExpiry(ttl: string): Date {
    const defaultDate = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    if (ttl.length < 2) {
      return defaultDate();
    }

    const numeric = Number.parseInt(ttl.slice(0, -1), 10);
    if (Number.isNaN(numeric) || numeric <= 0) {
      return defaultDate();
    }

    const unit = ttl.slice(-1);
    const base = Date.now();

    switch (unit) {
      case 'm':
        return new Date(base + numeric * 60 * 1000);
      case 'h':
        return new Date(base + numeric * 60 * 60 * 1000);
      case 'd':
        return new Date(base + numeric * 24 * 60 * 60 * 1000);
      default:
        return defaultDate();
    }
  }
}
