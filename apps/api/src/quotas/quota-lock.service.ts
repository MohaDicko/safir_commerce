import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import * as crypto from 'crypto';

/**
 * Gestionnaire de verrouillage distribué pour le moteur de quotas (DAE).
 * - Si REDIS_URL est configuré : utilise Redis Enterprise (SET NX PX + script Lua de libération atomique).
 * - Sinon (dev local sans Docker) : fallback automatique sur un Mutex atomique en mémoire.
 */
@Injectable()
export class QuotaLockService implements OnModuleDestroy {
  private readonly logger = new Logger(QuotaLockService.name);
  private redis: Redis | null = null;
  private readonly localLocks = new Map<string, Promise<void>>();

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      this.redis = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        lazyConnect: true,
      });
      this.redis.connect().catch((err) => {
        this.logger.warn(`Redis indisponible (${err.message}), bascule sur Mutex mémoire local.`);
        this.redis = null;
      });
    } else {
      this.logger.log('REDIS_URL non défini — utilisation du Mutex atomique en mémoire pour DAE.');
    }
  }

  async withLock<T>(resourceKey: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    if (this.redis) {
      return this.withRedisLock(resourceKey, ttlMs, fn);
    }
    return this.withMemoryLock(resourceKey, fn);
  }

  private async withRedisLock<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    const lockKey = `safir:dae:lock:${key}`;
    const token = crypto.randomUUID();
    const deadline = Date.now() + ttlMs;

    while (Date.now() < deadline) {
      const acquired = await this.redis!.set(lockKey, token, 'PX', ttlMs, 'NX');
      if (acquired === 'OK') {
        try {
          return await fn();
        } finally {
          const releaseScript = `
            if redis.call("get", KEYS[1]) == ARGV[1] then
              return redis.call("del", KEYS[1])
            else
              return 0
            end
          `;
          await this.redis!.eval(releaseScript, 1, lockKey, token).catch(() => {});
        }
      }
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error(`Timeout verrou concurrentiel DAE sur ${key}`);
  }

  private async withMemoryLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.localLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = previous.then(() => current);
    this.localLocks.set(key, chained);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.localLocks.get(key) === chained) {
        this.localLocks.delete(key);
      }
    }
  }

  getEngineStatus() {
    return {
      backend: this.redis ? 'REDIS_ENTERPRISE' : 'IN_MEMORY_MUTEX',
      activeLocalLocks: this.localLocks.size,
    };
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit();
    }
  }
}
