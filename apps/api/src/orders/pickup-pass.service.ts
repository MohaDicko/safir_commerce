import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';
import { IndustrialUnit, PickupQrPayload } from '@safir/shared';

@Injectable()
export class PickupPassService {
  private getSecret(): string {
    return process.env.HMAC_SECRET || 'safir-commerce-pickup-hmac-sha256-secret-2026';
  }

  private canonicalString(data: Omit<PickupQrPayload, 'sig'>): string {
    return [
      data.v,
      data.passCode,
      data.orderNumber,
      data.siteCode,
      data.distributorCode,
      data.productSku,
      data.authorizedQty,
      data.unit,
      data.iat,
      data.exp,
    ].join('|');
  }

  signPayload(data: Omit<PickupQrPayload, 'sig'>): PickupQrPayload {
    const sig = crypto
      .createHmac('sha256', this.getSecret())
      .update(this.canonicalString(data))
      .digest('hex');

    return { ...data, sig };
  }

  verifyPayload(payload: PickupQrPayload): { valid: boolean; reason?: string } {
    if (!payload || !payload.sig || !payload.passCode) {
      return { valid: false, reason: 'Structure de jeton QR invalide' };
    }
    const { sig, ...unsigned } = payload;
    const expected = crypto
      .createHmac('sha256', this.getSecret())
      .update(this.canonicalString(unsigned))
      .digest('hex');

    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return { valid: false, reason: 'Signature cryptographique HMAC-SHA256 falsifiée ou invalide' };
    }

    if (Date.now() > payload.exp) {
      return { valid: false, reason: 'Bon d\'enlèvement expiré' };
    }

    return { valid: true };
  }

  async generateQrDataUrl(payload: PickupQrPayload): Promise<string> {
    return QRCode.toDataURL(JSON.stringify(payload), {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 260,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  }

  buildPassCode(): string {
    const yr = new Date().getFullYear();
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `BE-${yr}-${rand}`;
  }

  createSignedPickupData(params: {
    orderNumber: string;
    siteCode: string;
    distributorCode: string;
    productSku: string;
    authorizedQty: number;
    unit: IndustrialUnit;
  }) {
    const passCode = this.buildPassCode();
    const iat = Date.now();
    const exp = iat + 72 * 60 * 60 * 1000; // Valide 72h
    const signed = this.signPayload({
      v: 1,
      passCode,
      orderNumber: params.orderNumber,
      siteCode: params.siteCode,
      distributorCode: params.distributorCode,
      productSku: params.productSku,
      authorizedQty: params.authorizedQty,
      unit: params.unit,
      iat,
      exp,
    });
    return { passCode, signed, expiresAt: new Date(exp) };
  }
}
