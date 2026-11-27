'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface QrCameraScannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (rawText: string) => void;
}

export function QrCameraScannerModal({
  open,
  onOpenChange,
  onDetected,
}: QrCameraScannerModalProps) {
  const [error, setError] = useState<string>('');
  const [starting, setStarting] = useState(false);
  const scannerRef = useRef<any>(null);
  const regionId = 'safir-qr-camera-region';

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setError('');
    setStarting(true);

    async function startScanner() {
      try {
        const mod = await import('html5-qrcode');
        if (cancelled) return;
        const { Html5Qrcode } = mod;
        const qr = new Html5Qrcode(regionId);
        scannerRef.current = qr;

        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 230, height: 230 } },
          (decodedText: string) => {
            if (cancelled) return;
            onDetected(decodedText);
            onOpenChange(false);
          },
          () => {
            // Ignorer les trames sans QR code détecté
          },
        );
      } catch (err: any) {
        if (!cancelled) {
          setError(
            err?.message ||
              'Caméra inaccessible ou permission refusée. Vérifiez les autorisations du navigateur ou utilisez la saisie manuelle.',
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    const timer = setTimeout(startScanner, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        try {
          const stopPromise = instance.stop();
          if (stopPromise && typeof stopPromise.then === 'function') {
            stopPromise.then(() => instance.clear?.()).catch(() => {});
          }
        } catch {
          // ignore cleanup errors when camera never started
        }
      }
    };
  }, [open, onDetected, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md tdm-card tdm-orange-corner">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#0A1F44]">
            <Camera className="w-4 h-4 text-[#1260EC]" />
            Scanner Caméra — Bon d&apos;Enlèvement QR
          </DialogTitle>
          <DialogDescription>
            Présentez le QR Code HMAC-SHA256 du Bon d&apos;Enlèvement devant la caméra de la
            tablette de piste.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-xl overflow-hidden border border-[var(--tdm-border)] bg-[#0A1F44] min-h-[270px] flex items-center justify-center relative">
            <div id={regionId} className="w-full" />
            {starting && !error && (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-sky-200 bg-[#0A1F44]/85">
                Activation de la caméra...
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#F7931E] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Fermer le scanner
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
