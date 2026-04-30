import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { TenantId } from '../../common/decorators/tenant-id.decorator';

const COOKIE_NAME = 'refresh_token';
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict' as const,
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function extractRefreshToken(req: Request, body?: RefreshTokenDto): string | undefined {
  const cookies = parseCookies(req.headers['cookie']);
  return cookies[COOKIE_NAME] ?? body?.refreshToken;
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';').map((c) => {
      const eqIdx = c.indexOf('=');
      const k = eqIdx >= 0 ? c.slice(0, eqIdx).trim() : c.trim();
      const v = eqIdx >= 0 ? c.slice(eqIdx + 1) : '';
      return [k, v];
    }),
  );
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Login do usuário no tenant' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso' })
  @ApiResponse({ status: 401, description: 'Credenciais inválidas' })
  async login(
    @TenantId() tenantId: string,
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(tenantId, dto);
    res.cookie(COOKIE_NAME, result.data.refreshToken, {
      ...COOKIE_OPTIONS,
      secure: process.env['NODE_ENV'] === 'production',
    });
    return { data: { accessToken: result.data.accessToken }, meta: null };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar access token via cookie ou body' })
  @ApiResponse({ status: 200, description: 'Token renovado' })
  @ApiResponse({ status: 401, description: 'Refresh token inválido' })
  async refresh(
    @TenantId() tenantId: string,
    @Req() req: Request,
    @Body() body: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = extractRefreshToken(req, body);
    const result = await this.authService.refresh(tenantId, refreshToken ?? '');
    res.cookie(COOKIE_NAME, result.data.refreshToken, {
      ...COOKIE_OPTIONS,
      secure: process.env['NODE_ENV'] === 'production',
    });
    return { data: { accessToken: result.data.accessToken }, meta: null };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Logout — invalida refresh token' })
  async logout(
    @Req() req: Request,
    @Body() body: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = extractRefreshToken(req, body);
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }
    res.clearCookie(COOKIE_NAME, { path: COOKIE_OPTIONS.path });
  }
}
