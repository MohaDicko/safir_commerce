import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ROLES_KEY } from './roles.decorator';
import { UserRole } from '@safir/shared';

export interface AuthUser {
  sub: string;
  email: string;
  fullName: string;
  role: UserRole;
  siteId?: string | null;
  distributorId?: string | null;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Jeton OAuth2/JWT manquant');
    }

    const token = authHeader.slice(7);
    let payload: AuthUser;
    try {
      payload = await this.jwtService.verifyAsync<AuthUser>(token, {
        secret: process.env.JWT_SECRET || 'safir-commerce-jwt-secret-change-in-production-2026',
      });
    } catch {
      throw new UnauthorizedException('Jeton expiré ou invalide');
    }

    request.user = payload;

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles && !requiredRoles.includes(payload.role)) {
      throw new ForbiddenException(`Accès refusé pour le rôle ${payload.role}`);
    }

    return true;
  }
}
