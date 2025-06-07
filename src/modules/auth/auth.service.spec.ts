import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { TokensService } from '../tokens/tokens.service';
import { User, UserRole } from '../users/entities/user.entity';
import { RefreshToken } from '../tokens/entities/refresh-token.entity';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

describe('AuthService', () => {
  const bcryptHashMock = bcrypt.hash as unknown as jest.Mock;
  const bcryptCompareMock = bcrypt.compare as unknown as jest.Mock;

  let authService: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let tokensService: jest.Mocked<TokensService>;
  let jwtService: jest.Mocked<JwtService>;
  let configService: jest.Mocked<ConfigService>;

  const baseUser: User = {
    id: 'user-id',
    email: 'user@example.com',
    passwordHash: 'hashed-password',
    firstName: 'Jane',
    lastName: 'Doe',
    role: UserRole.USER,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    usersService = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      updateProfile: jest.fn()
    } as unknown as jest.Mocked<UsersService>;

    tokensService = {
      issueRefreshToken: jest.fn(),
      revokeRefreshToken: jest.fn(),
      validateRefreshToken: jest.fn()
    } as unknown as jest.Mocked<TokensService>;

    jwtService = {
      signAsync: jest.fn()
    } as unknown as jest.Mocked<JwtService>;

    configService = {
      get: jest.fn()
    } as unknown as jest.Mocked<ConfigService>;

    configService.get.mockImplementation((key: string, defaultValue?: unknown) => {
      if (key === 'auth.bcryptSaltRounds') {
        return 10 as unknown;
      }
      return (defaultValue ?? null) as unknown;
    });

    authService = new AuthService(usersService, jwtService, tokensService, configService);

    bcryptHashMock.mockReset();
    bcryptCompareMock.mockReset();
  });

  describe('register', () => {
    it('creates a new user and returns tokens', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      bcryptHashMock.mockResolvedValue('secure-hash');
      const createdUser = { ...baseUser, passwordHash: 'secure-hash' };
      usersService.create.mockResolvedValue(createdUser);

      const expiresAt = new Date(Date.now() + 1000);
      tokensService.issueRefreshToken.mockResolvedValue({ token: 'refresh-token', expiresAt });
      jwtService.signAsync.mockResolvedValue('access-token');

      const result = await authService.register({
        email: 'user@example.com',
        password: 'password123',
        firstName: 'Jane',
        lastName: 'Doe',
        role: UserRole.USER
      });

      expect(usersService.findByEmail).toHaveBeenCalledWith('user@example.com');
      expect(bcryptHashMock).toHaveBeenCalledWith('password123', 10);
      expect(usersService.create).toHaveBeenCalledWith({
        email: 'user@example.com',
        passwordHash: 'secure-hash',
        firstName: 'Jane',
        lastName: 'Doe',
        role: UserRole.USER
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: createdUser.id,
        email: createdUser.email,
        role: createdUser.role
      });
      expect(tokensService.issueRefreshToken).toHaveBeenCalledWith(createdUser.id);
      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        refreshTokenExpiresAt: expiresAt,
        user: {
          id: createdUser.id,
          email: createdUser.email,
          firstName: createdUser.firstName,
          lastName: createdUser.lastName,
          role: createdUser.role
        }
      });
    });

    it('throws when email already used', async () => {
      usersService.findByEmail.mockResolvedValue(baseUser);

      await expect(
        authService.register({
          email: 'user@example.com',
          password: 'password123',
          firstName: 'Jane',
          lastName: 'Doe',
          role: UserRole.USER
        })
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('validateUser', () => {
    it('returns user when credentials are valid', async () => {
      usersService.findByEmail.mockResolvedValue(baseUser);
      bcryptCompareMock.mockResolvedValue(true);

      const user = await authService.validateUser('user@example.com', 'password123');

      expect(usersService.findByEmail).toHaveBeenCalledWith('user@example.com');
      expect(bcryptCompareMock).toHaveBeenCalledWith('password123', baseUser.passwordHash);
      expect(user).toBe(baseUser);
    });

    it('throws when user not found', async () => {
      usersService.findByEmail.mockResolvedValue(null);

      await expect(authService.validateUser('user@example.com', 'password123')).rejects.toBeInstanceOf(
        UnauthorizedException
      );
    });

    it('throws when password invalid', async () => {
      usersService.findByEmail.mockResolvedValue(baseUser);
      bcryptCompareMock.mockResolvedValue(false);

      await expect(authService.validateUser('user@example.com', 'wrong')).rejects.toBeInstanceOf(
        UnauthorizedException
      );
    });
  });

  describe('refreshTokens', () => {
    const refreshRecord: RefreshToken = {
      id: 'refresh-id',
      tokenHash: 'hash',
      userId: 'user-id',
      user: baseUser,
      expiresAt: new Date(Date.now() + 1000),
      createdAt: new Date()
    };

    it('throws when refresh token invalid', async () => {
      tokensService.validateRefreshToken.mockResolvedValue(null);

      await expect(authService.refreshTokens('refresh-token')).rejects.toBeInstanceOf(
        UnauthorizedException
      );
    });

    it('returns new tokens for valid refresh token', async () => {
      tokensService.validateRefreshToken.mockResolvedValue(refreshRecord);
      usersService.findById.mockResolvedValue(baseUser);
      tokensService.issueRefreshToken.mockResolvedValue({
        token: 'new-refresh',
        expiresAt: new Date(Date.now() + 2000)
      });
      jwtService.signAsync.mockResolvedValue('new-access');

      const result = await authService.refreshTokens('refresh-token');

      expect(tokensService.validateRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(usersService.findById).toHaveBeenCalledWith('user-id');
      expect(tokensService.revokeRefreshToken).toHaveBeenCalledWith('refresh-token');
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: baseUser.id,
        email: baseUser.email,
        role: baseUser.role
      });
      expect(result.accessToken).toBe('new-access');
      expect(result.refreshToken).toBe('new-refresh');
    });

    it('revokes token and throws when user missing', async () => {
      tokensService.validateRefreshToken.mockResolvedValue(refreshRecord);
      usersService.findById.mockResolvedValue(null);

      await expect(authService.refreshTokens('refresh-token')).rejects.toBeInstanceOf(
        UnauthorizedException
      );
      expect(tokensService.revokeRefreshToken).toHaveBeenCalledWith('refresh-token');
    });
  });
});
