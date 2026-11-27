import localforage from 'localforage';

export interface OfflineGateValidationItem {
  localId: string;
  idempotencyKey: string;
  passCode?: string;
  qrPayloadRaw?: string;
  truckPlate: string;
  driverName: string;
  driverIdNumber: string;
  weighingMode: 'WEIGHBRIDGE' | 'FLOWMETER';
  tareWeightTons?: number;
  grossWeightTons?: number;
  measuredVolumeLiters?: number;
  temperatureC?: number;
  supervisorOverride?: boolean;
  overrideReason?: string;
  notes?: string;
  offlineCapturedAt: string;
}

const QUEUE_KEY = 'safir_gate_offline_queue_v1';

const store =
  typeof window !== 'undefined'
    ? localforage.createInstance({
        name: 'safir-commerce-pwa',
        storeName: 'gate_operations',
      })
    : null;

export async function getOfflineQueue(): Promise<OfflineGateValidationItem[]> {
  if (!store) return [];
  const items = await store.getItem<OfflineGateValidationItem[]>(QUEUE_KEY);
  return items || [];
}

export async function enqueueOfflineValidation(
  item: Omit<OfflineGateValidationItem, 'localId' | 'offlineCapturedAt'>,
): Promise<OfflineGateValidationItem[]> {
  const current = await getOfflineQueue();
  const next: OfflineGateValidationItem[] = [
    ...current,
    {
      ...item,
      idempotencyKey:
        item.idempotencyKey ||
        `gate_off_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      localId: `off_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      offlineCapturedAt: new Date().toISOString(),
    },
  ];
  if (store) {
    await store.setItem(QUEUE_KEY, next);
  }
  return next;
}

export async function removeOfflineItems(localIds: string[]): Promise<OfflineGateValidationItem[]> {
  const current = await getOfflineQueue();
  const remaining = current.filter((i) => !localIds.includes(i.localId));
  if (store) {
    await store.setItem(QUEUE_KEY, remaining);
  }
  return remaining;
}

export async function clearOfflineQueue(): Promise<void> {
  if (store) {
    await store.setItem(QUEUE_KEY, []);
  }
}
