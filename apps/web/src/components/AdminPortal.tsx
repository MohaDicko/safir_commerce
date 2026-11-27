'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Database,
  RefreshCw,
  Server,
  Sliders,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatXof } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AdminAnalyticsPanel } from '@/components/AdminAnalyticsPanel';

export type AdminViewKey = 'analytics' | 'quotas' | 'habilitations' | 'sap' | 'stocks';

export function AdminPortal({
  user,
  activeView = 'analytics',
  onNavigateView,
}: {
  user: any;
  activeView?: AdminViewKey;
  onNavigateView?: (v: AdminViewKey) => void;
}) {
  const [sites, setSites] = useState<any[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<string>(user?.siteId || '');
  const [overview, setOverview] = useState<any | null>(null);
  const [analytics, setAnalytics] = useState<any | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [savingSap, setSavingSap] = useState(false);
  const [sapForm, setSapForm] = useState({
    sapErpType: 'S4HANA',
    sapIntegrationMode: 'MOCK',
    sapEndpointUrl: '',
    sapPlantCode: '',
    sapCompanyCode: '',
    weighingTolerancePct: 3.0,
  });
  const [quotaForm, setQuotaForm] = useState({
    distributorId: '',
    productId: '',
    period: 'MONTHLY',
    allocatedQty: 250,
  });
  const [notice, setNotice] = useState('');

  async function loadAll(siteIdOverride?: string) {
    try {
      const allSites = await apiFetch<any[]>('/catalog/sites');
      const safeSites = Array.isArray(allSites) ? allSites : [];
      setSites(safeSites);
      const activeId = siteIdOverride || selectedSiteId || safeSites[0]?.id;
      if (!activeId) return;
      setSelectedSiteId(activeId);

      const [ov, an, ords] = await Promise.all([
        apiFetch<any>(`/catalog/admin/site-overview?siteId=${activeId}`).catch(() => null),
        apiFetch<any>(`/catalog/admin/analytics?siteId=${activeId}`).catch(() => null),
        apiFetch<any[]>(`/orders?siteId=${activeId}`).catch(() => []),
      ]);
      if (ov) setOverview(ov);
      if (an) setAnalytics(an);
      if (Array.isArray(ords)) setOrders(ords);
      if (ov?.site) {
        setSapForm({
          sapErpType: ov.site.sapErpType || 'S4HANA',
          sapIntegrationMode: ov.site.sapIntegrationMode || 'LIVE_MOCK',
          sapEndpointUrl: ov.site.sapEndpointUrl || '',
          sapPlantCode: ov.site.sapPlantCode || 'PL-1010',
          sapCompanyCode: ov.site.sapCompanyCode || 'ML10',
          weighingTolerancePct: ov.site.weighingTolerancePct ?? 3.0,
        });
      }
      if (!quotaForm.distributorId && ov?.distributors?.[0]) {
        setQuotaForm((f) => ({
          ...f,
          distributorId: ov.distributors[0].id,
          productId: ov.products?.[0]?.id || '',
        }));
      }
    } catch (err) {
      console.error('Erreur chargement portail administration:', err);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSaveSap(e: React.FormEvent) {
    e.preventDefault();
    setSavingSap(true);
    setNotice('');
    try {
      await apiFetch(`/sap/sites/${selectedSiteId}/config`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...sapForm,
          weighingTolerancePct: Number(sapForm.weighingTolerancePct),
        }),
      });
      setNotice(
        `Paramétrage SAP & tolérance (±${sapForm.weighingTolerancePct}%) enregistrés pour ${overview?.site?.code}.`,
      );
      await loadAll(selectedSiteId);
    } finally {
      setSavingSap(false);
    }
  }

  async function toggleAuthorization(distributorId: string, nextVal: boolean) {
    await apiFetch('/catalog/admin/authorizations', {
      method: 'POST',
      body: JSON.stringify({
        siteId: selectedSiteId,
        distributorId,
        isAuthorized: nextVal,
      }),
    });
    await loadAll(selectedSiteId);
  }

  async function handleSaveQuota(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/catalog/admin/quotas', {
      method: 'POST',
      body: JSON.stringify({
        siteId: selectedSiteId,
        ...quotaForm,
      }),
    });
    setNotice('Allocation périodique DAE mise à jour.');
    await loadAll(selectedSiteId);
  }

  async function handleFinancialAction(orderId: string, approve: boolean) {
    await apiFetch(`/orders/${orderId}/${approve ? 'approve-financial' : 'reject'}`, {
      method: 'POST',
      body: JSON.stringify({
        note: approve
          ? 'Dérogation financière validée par la Direction Usine'
          : 'Rejeté pour dépassement du plafond crédit ERP',
      }),
    });
    await loadAll(selectedSiteId);
  }

  const pendingApprovals = orders.filter((o) => o.status === 'PENDING_FINANCIAL_APPROVAL');
  const authorizedCount =
    overview?.distributors?.filter((d: any) => d.isAuthorized).length ?? 0;

  return (
    <div className="space-y-6">
      {/* En-tête Multi-Tenant Tandem */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F7931E]">
            Direction Usine &amp; Gouvernance Site
          </p>
          <h1 className="text-2xl font-extrabold text-[var(--tdm-text)] tracking-tight mt-0.5">
            {overview?.site?.name || 'Chargement du périmètre...'}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-[var(--tdm-muted)]">
            <span>Division SAP : {overview?.site?.sapPlantCode}</span>
            <span>·</span>
            <span>Société : {overview?.site?.sapCompanyCode}</span>
            <span>·</span>
            <Badge variant={overview?.site?.sapErpType === 'S4HANA' ? 'sapS4' : 'sapB1'}>
              {overview?.site?.sapErpType === 'S4HANA'
                ? 'SAP S/4HANA · OData v4'
                : 'SAP B1 · Service Layer v2'}
            </Badge>
            <Badge variant="outline">
              Tolérance Guérite : ±{overview?.site?.weighingTolerancePct ?? 3}%
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={selectedSiteId}
            onChange={(e) => loadAll(e.target.value)}
            className="w-72 font-semibold horizon-input"
          >
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name} ({s.sapErpType})
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            size="icon"
            aria-label="Actualiser les données du site"
            onClick={() => loadAll(selectedSiteId)}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* KPI Strip Tandem Elevé */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="tdm-orange-corner tdm-card-hover border-l-4 border-l-[#F37021]">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Dérogations en attente
              </div>
              <div className="mt-1 text-2xl font-black text-[#F37021] tabular-nums">
                {pendingApprovals.length}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">Arbitrage crédit SAP BTP</div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-[#F37021] flex items-center justify-center shrink-0 border border-amber-500/20">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-[#0072CE]">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Distributeurs habilités
              </div>
              <div className="mt-1 text-2xl font-black text-[var(--tdm-text)] tabular-nums">
                {authorizedCount} <span className="text-sm font-semibold text-[var(--tdm-muted)]">/ {overview?.distributors?.length ?? 0}</span>
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                Cloisonnement multi-tenant ABAC
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-500/10 text-[#0072CE] dark:text-[#3898FF] flex items-center justify-center shrink-0 border border-sky-500/20">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-violet-500">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Moteur de quotas DAE
              </div>
              <div className="mt-1 text-sm font-mono font-black text-violet-600 dark:text-violet-400">
                {overview?.daeEngine?.backend || 'IN_MEMORY_MUTEX'}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                {overview?.quotas?.length ?? 0} enveloppes sous verrou
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0 border border-violet-500/20">
              <Cpu className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-emerald-500">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Commandes site
              </div>
              <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {orders.length}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 pulse-dot" />
                <span>Mode ERP : <strong className="font-mono text-[var(--tdm-text)]">{overview?.site?.sapIntegrationMode || 'MOCK'}</strong></span>
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pilules de navigation rapide secondaires (en miroir de la sidebar) */}
      {onNavigateView && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'analytics', label: 'Pilotage & Analytique' },
              { key: 'quotas', label: 'Quotas DAE' },
              { key: 'habilitations', label: 'Habilitations Distributeurs' },
              { key: 'sap', label: 'Connecteur SAP & Tolérance' },
              { key: 'stocks', label: 'Stocks & Catalogue' },
            ] as { key: AdminViewKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onNavigateView(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                activeView === tab.key
                  ? 'bg-[#0A1F44] text-white border-[#0A1F44]'
                  : 'bg-[var(--tdm-surface)] text-[var(--tdm-muted)] border-[var(--tdm-border)] hover:text-[var(--tdm-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
          {notice}
        </div>
      )}

      {/* Workflow d'Approbation Financière */}
      {pendingApprovals.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-amber-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F7931E]" />
              Approbations financières requises ({pendingApprovals.length})
            </CardTitle>
            <CardDescription className="text-amber-900/80">
              Commandes bloquées par le contrôle de solvabilité synchrone SAP en attente
              d&apos;arbitrage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingApprovals.map((o) => (
              <div
                key={o.id}
                className="bg-[var(--tdm-surface)] rounded-xl p-3.5 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[var(--tdm-text)]">
                      {o.orderNumber}
                    </span>
                    <span className="font-semibold text-[var(--tdm-text)]">
                      {o.distributor.legalName}
                    </span>
                    <span className="font-mono font-bold text-[#F7931E] tabular-nums">
                      {formatXof(o.totalAmountXof)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5">
                    {o.product.name} ({o.quantity}) — {o.financialApprovalNote}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => handleFinancialAction(o.id, true)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Valider la dérogation
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleFinancialAction(o.id, false)}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Rejeter
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Vues dédiées */}
      {activeView === 'analytics' && <AdminAnalyticsPanel analytics={analytics} />}

      {activeView === 'quotas' && (
        <Card>
          <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
            <CardTitle className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#1260EC]" />
              Allocation dynamique des quotas périodiques (DAE)
            </CardTitle>
            <CardDescription>
              Définissez les plafonds journaliers, hebdomadaires ou mensuels par distributeur et
              article.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <form
              onSubmit={handleSaveQuota}
              className="grid grid-cols-1 md:grid-cols-5 gap-3 p-4 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] items-end"
            >
              <div className="space-y-1.5">
                <Label>Distributeur</Label>
                <Select
                  value={quotaForm.distributorId}
                  onChange={(e) => setQuotaForm({ ...quotaForm, distributorId: e.target.value })}
                  className="horizon-input"
                >
                  {overview?.distributors?.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.legalName}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Article</Label>
                <Select
                  value={quotaForm.productId}
                  onChange={(e) => setQuotaForm({ ...quotaForm, productId: e.target.value })}
                  className="horizon-input"
                >
                  {overview?.products?.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Périodicité</Label>
                <Select
                  value={quotaForm.period}
                  onChange={(e) => setQuotaForm({ ...quotaForm, period: e.target.value })}
                  className="horizon-input"
                >
                  <option value="DAILY">Journalière</option>
                  <option value="WEEKLY">Hebdomadaire</option>
                  <option value="MONTHLY">Mensuelle</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Volume alloué</Label>
                <Input
                  type="number"
                  value={quotaForm.allocatedQty}
                  onChange={(e) =>
                    setQuotaForm({ ...quotaForm, allocatedQty: Number(e.target.value) })
                  }
                  className="horizon-input font-mono tabular-nums"
                />
              </div>
              <Button type="submit" className="h-[40px]">
                Enregistrer le quota
              </Button>
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Distributeur</TableHead>
                  <TableHead>Article</TableHead>
                  <TableHead>Période</TableHead>
                  <TableHead className="text-right">Alloué</TableHead>
                  <TableHead className="text-right">Réservé</TableHead>
                  <TableHead className="text-right">Consommé</TableHead>
                  <TableHead className="text-right">Disponible</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview?.quotas?.map((q: any) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-semibold">{q.distributor.legalName}</TableCell>
                    <TableCell>{q.product.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{q.period}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {q.allocatedQty.toLocaleString('fr-FR')}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-[#F7931E] font-semibold">
                      {q.reservedQty.toLocaleString('fr-FR')}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {q.consumedQty.toLocaleString('fr-FR')}
                    </TableCell>
                    <TableCell className="text-right font-mono font-extrabold tabular-nums text-[#1260EC]">
                      {q.remainingQty.toLocaleString('fr-FR')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {activeView === 'habilitations' && (
        <Card>
          <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1260EC]" />
              Cloisonnement multi-tenant des distributeurs
            </CardTitle>
            <CardDescription>
              Contrôlez explicitement quels distributeurs agréés sont autorisés à commander sur{' '}
              {overview?.site?.name}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Raison sociale</TableHead>
                  <TableHead>Code Partenaire SAP</TableHead>
                  <TableHead className="text-right">Plafond Crédit (Mock)</TableHead>
                  <TableHead className="text-right">Habilitation Site</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview?.distributors?.map((d: any) => (
                  <TableRow key={d.id}>
                    <TableCell>
                      <div className="font-semibold">{d.legalName}</div>
                      <div className="text-[11px] text-[var(--tdm-muted)]">{d.city}</div>
                    </TableCell>
                    <TableCell className="font-mono">{d.sapBusinessPartnerCode}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatXof(d.defaultCreditLimit)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-2.5">
                        <span className="text-[11px] text-[var(--tdm-muted)]">
                          {d.isAuthorized ? 'Autorisé' : 'Suspendu'}
                        </span>
                        <Switch
                          checked={d.isAuthorized}
                          onCheckedChange={(val) => toggleAuthorization(d.id, val)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {activeView === 'sap' && (
        <Card className="max-w-2xl tdm-orange-corner">
          <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
            <CardTitle className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#1260EC]" />
              Paramétrage SAP ERP &amp; Tolérance Anti-Fraude Guérite
            </CardTitle>
            <CardDescription>
              Basculez entre SAP S/4HANA (OData v4) et SAP Business One (Service Layer v2) et
              fixez le seuil d&apos;écart autorisé en guérite.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleSaveSap} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Système ERP cible</Label>
                  <Select
                    value={sapForm.sapErpType}
                    onChange={(e) => setSapForm({ ...sapForm, sapErpType: e.target.value })}
                    className="horizon-input"
                  >
                    <option value="S4HANA">SAP S/4HANA (OData v4 / BTP)</option>
                    <option value="SAP_B1">SAP Business One (Service Layer v2)</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Mode d&apos;exécution</Label>
                  <Select
                    value={sapForm.sapIntegrationMode}
                    onChange={(e) =>
                      setSapForm({ ...sapForm, sapIntegrationMode: e.target.value })
                    }
                    className="horizon-input"
                  >
                    <option value="MOCK">MOCK — Simulateur BTP local</option>
                    <option value="LIVE">LIVE — Appels HTTP SAP réels</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Division / Entrepôt SAP</Label>
                  <Input
                    value={sapForm.sapPlantCode}
                    onChange={(e) => setSapForm({ ...sapForm, sapPlantCode: e.target.value })}
                    className="horizon-input font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Société / CompanyDB</Label>
                  <Input
                    value={sapForm.sapCompanyCode}
                    onChange={(e) => setSapForm({ ...sapForm, sapCompanyCode: e.target.value })}
                    className="horizon-input font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tolérance Guérite (± %)</Label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="15"
                    value={sapForm.weighingTolerancePct}
                    onChange={(e) =>
                      setSapForm({ ...sapForm, weighingTolerancePct: Number(e.target.value) })
                    }
                    className="horizon-input font-mono font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>URL Endpoint SAP BTP / Service Layer</Label>
                <Input
                  value={sapForm.sapEndpointUrl}
                  onChange={(e) => setSapForm({ ...sapForm, sapEndpointUrl: e.target.value })}
                  className="horizon-input font-mono"
                />
              </div>

              <Button type="submit" disabled={savingSap}>
                {savingSap ? 'Application en cours...' : 'Enregistrer la configuration site'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeView === 'stocks' && (
        <Card>
          <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
            <CardTitle className="flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-700" />
              Catalogue &amp; disponibilités usine
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Code Article SAP</TableHead>
                  <TableHead>Désignation</TableHead>
                  <TableHead className="text-right">Tarif Base</TableHead>
                  <TableHead className="text-right">Stock Disponible</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview?.products?.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-semibold">{p.sku}</TableCell>
                    <TableCell className="font-mono text-[var(--tdm-muted)]">
                      {p.sapMaterialCode}
                    </TableCell>
                    <TableCell className="font-semibold">{p.name}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatXof(p.basePriceXof)}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold tabular-nums text-emerald-700">
                      {p.availableStock.toLocaleString('fr-FR')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
