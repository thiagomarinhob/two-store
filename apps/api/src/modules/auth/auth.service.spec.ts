import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import * as bcrypt from 'bcrypt';

const mockPrisma = {
  user: {
    findFirst: jest.fn(),
  },
};

const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
};

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const mockConfig = {
  get: jest.fn(),
  getOrThrow: jest.fn(),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfig },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
    mockConfig.get.mockReturnValue(undefined); // no JWT_REFRESH_SECRET → plain UUID
  });

  describe('login', () => {
    const tenantId = 'tenant-1';
    const dto = { email: 'user@test.com', password: 'Secret@123' };

    it('returns accessToken and refreshToken for valid credentials', async () => {
      const hash = await bcrypt.hash(dto.password, 10);
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        passwordHash: hash,
      });
      mockJwtService.sign.mockReturnValue('access-token-xyz');
      mockRedis.set.mockResolvedValue(undefined);

      const result = await service.login(tenantId, dto);

      expect(result.data.accessToken).toBe('access-token-xyz');
      expect(result.data.refreshToken).toBeDefined();
      expect(mockRedis.set).toHaveBeenCalledWith(
        expect.stringContaining('refresh:'),
        expect.objectContaining({ userId: 'user-1', tenantId }),
        expect.any(Number),
      );
    });

    it('throws UnauthorizedException for unknown email', async () => {
      mockPrisma.user.findFirst.mockResolvedValue(null);

      await expect(service.login(tenantId, dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for wrong password', async () => {
      const hash = await bcrypt.hash('other-password', 10);
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        passwordHash: hash,
      });

      await expect(service.login(tenantId, dto)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const tenantId = 'tenant-1';
    const refreshToken = 'valid-uuid-token';

    it('issues new access token for valid refresh token', async () => {
      mockRedis.get.mockResolvedValue({ userId: 'user-1', tenantId, email: 'u@t.com' });
      mockRedis.del.mockResolvedValue(undefined);
      mockRedis.set.mockResolvedValue(undefined);
      mockJwtService.sign.mockReturnValue('new-access-token');

      const result = await service.refresh(tenantId, refreshToken);

      expect(result.data.accessToken).toBe('new-access-token');
      expect(mockRedis.del).toHaveBeenCalledWith(`refresh:${refreshToken}`);
    });

    it('throws UnauthorizedException for expired/missing refresh token', async () => {
      mockRedis.get.mockResolvedValue(null);

      await expect(service.refresh(tenantId, refreshToken)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws ForbiddenException when refresh token belongs to a different tenant', async () => {
      mockRedis.get.mockResolvedValue({
        userId: 'user-1',
        tenantId: 'other-tenant',
        email: 'u@t.com',
      });

      await expect(service.refresh(tenantId, refreshToken)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('logout', () => {
    it('deletes refresh token from Redis', async () => {
      mockRedis.del.mockResolvedValue(undefined);

      await service.logout('some-token');

      expect(mockRedis.del).toHaveBeenCalledWith('refresh:some-token');
    });
  });
});
