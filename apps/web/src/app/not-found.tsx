import Link from 'next/link';
import { ArrowLeft, Compass } from 'lucide-react';
import SafirLogo from '@/components/SafirLogo';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
      <Card className="max-w-md w-full tdm-orange-corner">
        <CardContent className="p-8 text-center space-y-5">
          <div className="flex justify-center">
            <SafirLogo variant="light-bg" size="sm" showTagline />
          </div>
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#EEF4FC] text-[#1260EC] flex items-center justify-center">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-widest text-[#F7931E]">
              Erreur 404
            </div>
            <h1 className="text-lg font-extrabold text-[var(--tdm-text)]">
              Page introuvable
            </h1>
            <p className="text-xs text-[var(--tdm-muted)]">
              L&apos;adresse demandée n&apos;existe pas ou a été déplacée dans le portail Safir
              Commerce.
            </p>
          </div>
          <Button asChild className="w-full">
            <Link href="/">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Retour au portail
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
