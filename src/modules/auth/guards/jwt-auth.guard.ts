import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  override handleRequest(err: unknown, user: unknown, info: unknown, context: ExecutionContext) {
    if (err) {
      throw err;
    }

    return user;
  }
}
