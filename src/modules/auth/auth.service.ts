import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { UsersService } from '../users/users.service';
import { User, UserRole } from '../users/entities/user.entity';
import { TokensService } from '../tokens/tokens.service';
import { LoginResponseDto } from './dto/login-response.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly tokensService: TokensService,
    private readonly configService: ConfigService
  ) {}

  async register(dto: RegisterDto): Promise<LoginResponseDto> {
    const existingUser = await this.usersService.findByEmail(dto.email);
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const saltRounds = this.configService.get<number>('auth.bcryptSaltRounds', 10);
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.usersService.create({
      email: dto.email,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      role: dto.role ?? UserRole.USER
    });

    return this.buildAuthResponse(user);
  }

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return user;
  }

  async login(user: User): Promise<LoginResponseDto> {
    return this.buildAuthResponse(user);
  }

  async refreshTokens(refreshToken: string): Promise<LoginResponseDto> {
    const storedToken = await this.tokensService.validateRefreshToken(refreshToken);

    if (!storedToken) {
      throw new UnauthorizedException('Refresh token invalid or expired');
    }

    const user = await this.usersService.findById(storedToken.userId);
    if (!user) {
      await this.tokensService.revokeRefreshToken(refreshToken);
      throw new UnauthorizedException('User not found');
    }

    await this.tokensService.revokeRefreshToken(refreshToken);
    return this.buildAuthResponse(user);
  }

  private async buildAuthResponse(user: User): Promise<LoginResponseDto> {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = await this.tokensService.issueRefreshToken(user.id);

    return {
      accessToken,
      refreshToken: refreshToken.token,
      refreshTokenExpiresAt: refreshToken.expiresAt,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName ?? null,
        lastName: user.lastName ?? null,
        role: user.role
      }
    };
  }
}
