'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import SafirLogo from '@/components/SafirLogo';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
      <Card className="max-w-md w-full tdm-orange-corner">
        <CardContent className="p-8 text-center space-y-5">
          <div className="flex justify-center">
            <SafirLogo variant="light-bg" size="sm" showTagline />
          </div>
          <div className="mx-auto w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-extrabold text-[var(--tdm-text)]">
              Incident technique temporaire
            </h1>
            <p className="text-xs text-[var(--tdm-muted)] leading-relaxed">
              {error?.message ||
                'Une erreur inattendue est survenue lors du chargement de cet écran.'}
            </p>
          </div>
          <Button onClick={reset} className="w-full">
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Recharger la vue
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
