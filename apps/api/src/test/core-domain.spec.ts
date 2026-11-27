import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { PickupPassService } from '../orders/pickup-pass.service';
import { QuotaLockService } from '../quotas/quota-lock.service';

describe('Safir Commerce — Core Domain Security & Concurrency', () => {
  it('signs and verifies HMAC-SHA256 PickupPass payloads and rejects tampering', () => {
    const svc = new PickupPassService();
    const { passCode, signed } = svc.createSignedPickupData({
      orderNumber: 'SC-2026-9001',
      siteCode: 'GMB-BKO',
      distributorCode: 'DIST-SOCIM',
      productSku: 'GMB-FAR-T55-SAC',
      authorizedQty: 40,
      unit: 'SACS_PALETTES',
    });

    assert.ok(passCode.startsWith('BE-'));
    const validRes = svc.verifyPayload(signed);
    assert.equal(validRes.valid, true);

    // Falsification de quantité (anti-fraude)
    const tampered = { ...signed, authorizedQty: 400 };
    const tamperedRes = svc.verifyPayload(tampered);
    assert.equal(tamperedRes.valid, false);
    assert.match(tamperedRes.reason || '', /HMAC-SHA256/i);

    // Bon expiré
    const expired = svc.signPayload({
      ...signed,
      exp: Date.now() - 1000,
    });
    const expiredRes = svc.verifyPayload(expired);
    assert.equal(expiredRes.valid, false);
    assert.match(expiredRes.reason || '', /expiré/i);
  });

  it('serializes concurrent DAE quota reservations without race conditions', async () => {
    const lock = new QuotaLockService();
    let remainingQuota = 50;
    let granted = 0;

    const attemptReserve = () =>
      lock.withLock('GMB-BKO:DIST-SOCIM:FAR', 3000, async () => {
        if (remainingQuota >= 30) {
          await new Promise((r) => setTimeout(r, 15));
          remainingQuota -= 30;
          granted++;
          return true;
        }
        return false;
      });

    const results = await Promise.all([attemptReserve(), attemptReserve(), attemptReserve()]);
    assert.equal(granted, 1);
    assert.equal(remainingQuota, 20);
    assert.deepEqual(results.filter(Boolean).length, 1);
  });
});
