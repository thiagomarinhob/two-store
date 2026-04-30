import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { LoginDto } from './dto/login.dto';

export interface JwtPayload {
  sub: string;
  tenantId: string | null;
  email: string;
  iat?: number;
  exp?: number;
}

interface RefreshTokenData {
  userId: string;
  tenantId: string;
  email: string;
}

const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  async login(tenantId: string, dto: LoginDto) {
    const user = await this.prisma.user.findFirst({
      where: { tenantId, email: dto.email, isActive: true, deletedAt: null },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Credenciais inválidas.');
    }

    const { accessToken, refreshToken } = await this.issueTokens(
      user.id,
      tenantId,
      user.email,
    );

    return {
      data: { accessToken, refreshToken },
      meta: null,
    };
  }

  async refresh(tenantId: string, refreshToken: string) {
    const data = await this.redis.get<RefreshTokenData>(
      `refresh:${refreshToken}`,
    );

    if (!data) {
      throw new UnauthorizedException('Refresh token inválido ou expirado.');
    }

    if (data.tenantId !== tenantId) {
      throw new ForbiddenException('Token não pertence a este tenant.');
    }

    // Rotate: invalidate old token, issue new pair
    await this.redis.del(`refresh:${refreshToken}`);
    const tokens = await this.issueTokens(data.userId, data.tenantId, data.email);

    return { data: { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }, meta: null };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.redis.del(`refresh:${refreshToken}`);
  }

  signAccessToken(payload: JwtPayload): string {
    return this.jwtService.sign(payload);
  }

  private async issueTokens(userId: string, tenantId: string, email: string) {
    const accessToken = this.jwtService.sign(
      { sub: userId, tenantId, email } satisfies Omit<JwtPayload, 'iat' | 'exp'>,
    );

    const refreshToken = randomUUID();
    const refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET');
    if (refreshSecret) {
      // Sign refresh token as JWT for tamper detection when secret is configured
      const signed = this.jwtService.sign(
        { sub: userId, tenantId, jti: refreshToken },
        { secret: refreshSecret, expiresIn: '7d' },
      );
      await this.redis.set(
        `refresh:${signed}`,
        { userId, tenantId, email } satisfies RefreshTokenData,
        REFRESH_TTL_SECONDS,
      );
      return { accessToken, refreshToken: signed };
    }

    await this.redis.set(
      `refresh:${refreshToken}`,
      { userId, tenantId, email } satisfies RefreshTokenData,
      REFRESH_TTL_SECONDS,
    );
    return { accessToken, refreshToken };
  }
}
