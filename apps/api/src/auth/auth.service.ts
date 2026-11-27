import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@safir/shared';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { site: true, distributor: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as UserRole,
      siteId: user.siteId,
      distributorId: user.distributorId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: process.env.JWT_SECRET || 'safir-commerce-jwt-secret-change-in-production-2026',
      expiresIn: '24h',
    });

    return {
      accessToken,
      authMode: process.env.AUTH_MODE || 'LOCAL_JWT',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        siteId: user.siteId,
        site: user.site,
        distributorId: user.distributorId,
        distributor: user.distributor,
      },
    };
  }

  async listDemoAccounts() {
    const users = await this.prisma.user.findMany({
      include: { site: true, distributor: true },
      orderBy: { role: 'asc' },
    });
    return users.map((u) => ({
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      siteName: u.site?.name || null,
      sapErpType: u.site?.sapErpType || null,
      distributorName: u.distributor?.legalName || null,
    }));
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        siteId: true,
        site: true,
        distributorId: true,
        distributor: true,
      },
    });
  }
}
