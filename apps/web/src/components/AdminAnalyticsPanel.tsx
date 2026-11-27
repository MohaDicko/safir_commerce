'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatXof } from '@/lib/api';

interface AdminAnalyticsPanelProps {
  analytics: any | null;
}

export function AdminAnalyticsPanel({ analytics }: AdminAnalyticsPanelProps) {
  if (!analytics) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement analytique">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[310px] w-full" />
          <Skeleton className="h-[310px] w-full" />
        </div>
      </div>
    );
  }

  const { quotaChart = [], creditChart = [], orderStats, gateStats } = analytics;
  const complianceRate = gateStats?.totalPassages
    ? Math.round(
        ((gateStats.totalPassages - gateStats.supervisorOverrides) / gateStats.totalPassages) * 100,
      )
    : 100;

  return (
    <div className="space-y-6">
      {/* KPI Conformité Guérite & Performance Commerciale */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="tdm-orange-corner">
          <CardContent className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--tdm-muted)]">
                Chiffre d&apos;Affaires Site
              </div>
              <div className="mt-1.5 text-xl font-extrabold text-[var(--tdm-text)] tabular-nums">
                {formatXof(orderStats?.totalRevenueXof || 0)}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-1">
                {orderStats?.loadedPgi || 0} PGI facturées · {orderStats?.delegatedTransportCount || 0}{' '}
                Transit Safir
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#EEF4FC] text-[#1260EC] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--tdm-muted)]">
                Conformité Guérite (±{gateStats?.tolerancePct ?? 3}%)
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-emerald-600 tabular-nums">
                {complianceRate}%
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-1">
                Écart moyen : {gateStats?.avgAbsVariancePct ?? 0}% sur {gateStats?.totalPassages ?? 0}{' '}
                pesées
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--tdm-muted)]">
                Dérogations &amp; Sync Offline
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-[#F7931E] tabular-nums">
                {gateStats?.supervisorOverrides ?? 0} / {gateStats?.offlineSynced ?? 0}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-1">
                Dérogations superviseur · Passages PWA offline
              </div>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#F7931E] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Graphiques Recharts Charte Tandem */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#EEF4FC] text-[#1260EC] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <CardTitle>Consommation des Quotas DAE</CardTitle>
                <CardDescription>Alloué vs Réservé vs Consommé par distributeur</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--tdm-muted)]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0A1F44] inline-block" /> Alloué
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F7931E] inline-block" /> Réservé
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1260EC] inline-block" /> Consommé
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[235px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quotaChart} barGap={4} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f1" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#6b7a93', fontWeight: 600 }}
                    axisLine={{ stroke: '#e2e8f1' }}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#6b7a93' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#f4f7fc' }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #e2e8f1',
                      fontSize: 12,
                      boxShadow: '0 8px 22px rgba(10,31,68,0.08)',
                    }}
                  />
                  <Bar dataKey="allocated" name="Alloué" fill="#0A1F44" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="reserved" name="Réservé" fill="#F7931E" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  <Bar dataKey="consumed" name="Consommé" fill="#1260EC" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-[#F7931E] flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <CardTitle>Solvabilité &amp; Encours Distributeurs</CardTitle>
                <CardDescription>Plafond Crédit SAP vs Encours Actuel (Millions FCFA)</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--tdm-muted)]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1260EC] inline-block" /> Limite
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F7931E] inline-block" /> Encours
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[235px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={creditChart} barGap={6} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f1" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#6b7a93', fontWeight: 600 }}
                    axisLine={{ stroke: '#e2e8f1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#6b7a93' }}
                    axisLine={false}
                    tickLine={false}
                    unit="M"
                  />
                  <Tooltip
                    cursor={{ fill: '#f4f7fc' }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #e2e8f1',
                      fontSize: 12,
                      boxShadow: '0 8px 22px rgba(10,31,68,0.08)',
                    }}
                  />
                  <Bar dataKey="limitM" name="Limite Crédit (M FCFA)" fill="#1260EC" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  <Bar dataKey="exposureM" name="Encours ERP (M FCFA)" fill="#F7931E" radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
