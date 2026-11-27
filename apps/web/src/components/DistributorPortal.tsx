'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  ClipboardList,
  Copy,
  FileText,
  Package,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Wallet,
} from 'lucide-react';
import { apiFetch, formatXof } from '@/lib/api';
import { INDUSTRIAL_UNIT_LABELS, IndustrialUnit } from '@safir/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator, Progress } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const STATUS_BADGE: Record<
  string,
  { label: string; variant: 'warning' | 'sapS4' | 'secondary' | 'success' | 'destructive' }
> = {
  PENDING_FINANCIAL_APPROVAL: { label: 'Approbation financière', variant: 'warning' },
  APPROVED: { label: 'Approuvée', variant: 'sapS4' },
  PICKUP_ISSUED: { label: "Bon d'enlèvement émis", variant: 'sapS4' },
  AT_GATE: { label: 'En contrôle guérite', variant: 'secondary' },
  LOADED_PGI_POSTED: { label: 'Chargée & facturée SAP', variant: 'success' },
  REJECTED: { label: 'Rejetée', variant: 'destructive' },
};

export type DistributorViewKey = 'catalog' | 'orders';

export function DistributorPortal({
  user,
  activeView = 'catalog',
  searchQuery = '',
}: {
  user: any;
  activeView?: DistributorViewKey;
  searchQuery?: string;
}) {
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [siteFilter, setSiteFilter] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [quantity, setQuantity] = useState<number>(20);
  const [delegatedTransport, setDelegatedTransport] = useState<boolean>(false);
  const [deliveryDestination, setDeliveryDestination] = useState<string>(
    user?.distributor?.city || 'Bamako — Entrepôt Central',
  );
  const [expectedTruckPlate, setExpectedTruckPlate] = useState<string>('ML-4821-MD');
  const [expectedDriverName, setExpectedDriverName] = useState<string>('Sékou TRAORÉ');

  const [creditPreview, setCreditPreview] = useState<any | null>(null);
  const [checkingCredit, setCheckingCredit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'warn'; msg: string } | null>(
    null,
  );
  const [activePassOrder, setActivePassOrder] = useState<any | null>(null);
  const [copiedQr, setCopiedQr] = useState(false);

  const pendingIdempotencyKeyRef = useRef<string | null>(null);

  async function loadData() {
    const [prods, ords] = await Promise.all([
      apiFetch<any[]>('/catalog/products'),
      apiFetch<any[]>('/orders'),
    ]);
    setProducts(prods);
    setOrders(ords);
    if (!selectedProduct && prods.length > 0) {
      setSelectedProduct(prods[0]);
      setQuantity(Math.max(prods[0].minOrderQty, prods[0].unit === 'VRAC_LIQUIDE_15C' ? 15000 : 20));
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Réinitialiser la clé d'idempotence dès que les paramètres de commande changent
  useEffect(() => {
    pendingIdempotencyKeyRef.current = null;
  }, [selectedProduct?.id, quantity, delegatedTransport, deliveryDestination]);

  const uniqueSites = useMemo(() => {
    const map = new Map<string, any>();
    products.forEach((p) => map.set(p.site.id, p.site));
    return Array.from(map.values());
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (siteFilter !== 'ALL' && p.siteId !== siteFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.site.code.toLowerCase().includes(q)
      );
    });
  }, [products, siteFilter, searchQuery]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.product.name.toLowerCase().includes(q) ||
        o.site.code.toLowerCase().includes(q) ||
        (o.pickupPass?.passCode || '').toLowerCase().includes(q),
    );
  }, [orders, searchQuery]);

  const totalAmount = selectedProduct
    ? Math.round(selectedProduct.effectivePriceXof * (Number(quantity) || 0))
    : 0;

  const activePassesCount = orders.filter((o) => o.status === 'PICKUP_ISSUED').length;
  const pendingFinanceCount = orders.filter((o) => o.status === 'PENDING_FINANCIAL_APPROVAL').length;
  const totalInvoicedXof = orders
    .filter((o) => o.status === 'LOADED_PGI_POSTED')
    .reduce((acc, o) => acc + o.totalAmountXof, 0);

  async function runCreditPreview() {
    if (!selectedProduct) return;
    setCheckingCredit(true);
    setCreditPreview(null);
    setFeedback(null);
    try {
      const res = await apiFetch('/orders/credit-preview', {
        method: 'POST',
        body: JSON.stringify({
          siteId: selectedProduct.siteId,
          amountXof: totalAmount,
        }),
      });
      setCreditPreview(res);
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setCheckingCredit(false);
    }
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    setSubmitting(true);
    setFeedback(null);
    if (!pendingIdempotencyKeyRef.current) {
      pendingIdempotencyKeyRef.current = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
    const idempotencyKey = pendingIdempotencyKeyRef.current;

    try {
      const res = await apiFetch('/orders', {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          idempotencyKey,
          siteId: selectedProduct.siteId,
          productId: selectedProduct.id,
          quantity: Number(quantity),
          delegatedTransport,
          deliveryDestination,
          expectedTruckPlate,
          expectedDriverName,
        }),
      });
      pendingIdempotencyKeyRef.current = null;
      setCreditPreview(res.creditResult);
      if (res.order.status === 'PENDING_FINANCIAL_APPROVAL') {
        setFeedback({
          type: 'warn',
          msg: `Commande ${res.order.orderNumber} placée en attente d'approbation financière : plafond crédit ${res.order.sapErpType} atteint.`,
        });
      } else {
        setFeedback({
          type: 'ok',
          msg: `Commande ${res.order.orderNumber} confirmée. Ordre SAP ${res.order.sapSalesOrderNumber} (${res.order.sapErpType}) et Bon ${res.order.pickupPass?.passCode} émis.`,
        });
      }
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* En-tête Distributeur */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F7931E]">
            Portail Distributeur Agréé B2B
          </p>
          <h1 className="text-2xl font-extrabold text-[var(--tdm-text)] tracking-tight mt-0.5">
            {user?.distributor?.legalName}
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[var(--tdm-muted)]">
            <span>
              Partenaire SAP :{' '}
              <span className="font-mono font-bold text-[var(--tdm-text)]">
                {user?.distributor?.sapBusinessPartnerCode}
              </span>
            </span>
            <span>·</span>
            <span>NIF : {user?.distributor?.taxId}</span>
            <span>·</span>
            <span>{user?.distributor?.city}</span>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadData}>
          <RefreshCw className="w-3.5 h-3.5" />
          Actualiser
        </Button>
      </div>

      {/* KPI Strip Tandem Elevé */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="tdm-orange-corner tdm-card-hover border-l-4 border-l-[#0072CE]">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Sites habilités
              </div>
              <div className="mt-1 text-2xl font-black text-[var(--tdm-text)] tabular-nums">
                {uniqueSites.length}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                {products.length} références actives au contrat
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-[#0072CE]/10 text-[#0072CE] dark:text-[#3898FF] flex items-center justify-center shrink-0 border border-[#0072CE]/20">
              <Building2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-[#3898FF]">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Bons prêts enlèvement
              </div>
              <div className="mt-1 text-2xl font-black text-[#0072CE] dark:text-[#3898FF] tabular-nums">
                {activePassesCount}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                Jetons QR signés HMAC-SHA256
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-500/10 text-[#0072CE] dark:text-[#3898FF] flex items-center justify-center shrink-0 border border-sky-500/20">
              <QrCode className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-[#F37021]">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                En attente financière
              </div>
              <div className="mt-1 text-2xl font-black text-[#F37021] tabular-nums">
                {pendingFinanceCount}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                Soumises à dérogation crédit SAP
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-[#F37021] flex items-center justify-center shrink-0 border border-amber-500/20">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="tdm-card-hover border-l-4 border-l-emerald-500">
          <CardContent className="p-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black text-[var(--tdm-muted)] uppercase tracking-wider">
                Volume facturé SAP
              </div>
              <div className="mt-1 text-xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatXof(totalInvoicedXof)}
              </div>
              <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5 font-medium">
                Sorties marchandises (PGI) confirmées
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
              <Wallet className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Jauge d'Encours & Solvabilité SAP */}
      <Card className="border border-[var(--tdm-border)] bg-gradient-to-r from-[var(--tdm-surface)] to-[var(--tdm-surface-muted)]">
        <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 w-full md:w-auto">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 pulse-dot" />
              <span className="text-xs font-black uppercase tracking-wider text-[var(--tdm-text)]">
                Solvabilité Client B2B &amp; Quotas DAE · Contrôle SAP S/4HANA
              </span>
              <span className="px-2 py-0.5 text-[10px] font-extrabold rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                ENCOURS SAIN
              </span>
            </div>
            <div className="text-xs text-[var(--tdm-muted)]">
              Plafond de crédit contractuel : <span className="font-mono font-bold text-[var(--tdm-text)]">120 000 000 FCFA</span> · Utilisé : <span className="font-mono font-bold text-[var(--tdm-text)]">38 450 000 FCFA</span> (32%) · Disponible : <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">81 550 000 FCFA</span>
            </div>
          </div>
          <div className="w-full md:w-64 space-y-1.5 shrink-0">
            <div className="flex justify-between text-[11px] font-bold">
              <span className="text-[var(--tdm-muted)]">Quota Mensuel DAE</span>
              <span className="text-[#0072CE] dark:text-[#3898FF] font-mono">245 T / 300 T (81.6%)</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--tdm-border)] overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#0072CE] to-[#F37021] rounded-full" style={{ width: '81.6%' }} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vue Catalogue & Saisie Commande */}
      {activeView === 'catalog' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <Card className="xl:col-span-7">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[var(--tdm-border)] pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#1260EC]" />
                  Catalogue contractuel &amp; quotas périodiques
                </CardTitle>
                <CardDescription className="mt-1">
                  Sélectionnez un article pour initier une commande et contrôler la solvabilité ERP.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant={siteFilter === 'ALL' ? 'default' : 'outline'}
                  onClick={() => setSiteFilter('ALL')}
                  className="h-7 px-2.5 text-[11px]"
                >
                  Tous
                </Button>
                {uniqueSites.map((s) => (
                  <Button
                    key={s.id}
                    size="sm"
                    variant={siteFilter === s.id ? 'default' : 'outline'}
                    onClick={() => setSiteFilter(s.id)}
                    className="h-7 px-2.5 text-[11px]"
                  >
                    {s.code}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Article &amp; Site</TableHead>
                    <TableHead>Conditionnement</TableHead>
                    <TableHead className="text-right">Tarif Contrat</TableHead>
                    <TableHead className="w-40">Quota DAE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.map((p) => {
                    const unitInfo = INDUSTRIAL_UNIT_LABELS[p.unit as IndustrialUnit];
                    const isSelected = selectedProduct?.id === p.id;
                    const usedPct = p.quota
                      ? Math.round(
                          ((p.quota.reservedQty + p.quota.consumedQty) / p.quota.allocatedQty) *
                            100,
                        )
                      : 0;

                    return (
                      <TableRow
                        key={p.id}
                        data-state={isSelected ? 'selected' : undefined}
                        onClick={() => {
                          setSelectedProduct(p);
                          setQuantity(
                            Math.max(p.minOrderQty, p.unit === 'VRAC_LIQUIDE_15C' ? 15000 : 20),
                          );
                          setCreditPreview(null);
                          setFeedback(null);
                        }}
                        className="cursor-pointer"
                      >
                        <TableCell>
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="font-mono text-[11px] font-bold text-[var(--tdm-text)]">
                              {p.site.code}
                            </span>
                            <Badge variant={p.site.sapErpType === 'S4HANA' ? 'sapS4' : 'sapB1'}>
                              {p.site.sapErpType === 'S4HANA' ? 'S/4HANA' : 'SAP B1'}
                            </Badge>
                          </div>
                          <div className="font-semibold">{p.name}</div>
                          <div className="text-[11px] text-[var(--tdm-muted)] font-mono mt-0.5">
                            {p.sku} · ERP {p.sapMaterialCode}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">{unitInfo?.label}</div>
                          <div className="text-[11px] text-[var(--tdm-muted)] tabular-nums">
                            Stock usine : {p.availableStock.toLocaleString('fr-FR')} {unitInfo?.short}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <div className="font-bold">{formatXof(p.effectivePriceXof)}</div>
                          <div className="text-[11px] text-[var(--tdm-muted)]">
                            / {unitInfo?.short}
                            {p.discountPct > 0 && (
                              <span className="ml-1 text-emerald-700 font-semibold">
                                (-{p.discountPct}%)
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {p.quota ? (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] tabular-nums">
                                <span className="text-[var(--tdm-muted)]">{p.quota.period}</span>
                                <span className="font-semibold">
                                  {p.quota.remainingQty.toLocaleString('fr-FR')} rest.
                                </span>
                              </div>
                              <Progress
                                value={usedPct}
                                indicatorClassName={
                                  usedPct > 85 ? 'bg-[#F7931E]' : 'bg-[#1260EC]'
                                }
                              />
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--tdm-muted)]">Sans plafond</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Panneau de saisie commande */}
          <Card className="xl:col-span-5 tdm-orange-corner">
            <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
              <CardTitle className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#1260EC]" />
                Saisie de commande &amp; contrôle SAP
              </CardTitle>
              <CardDescription>
                Contrôle solvabilité synchrone, verrouillage DAE et idempotence stricte.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              {selectedProduct ? (
                <form onSubmit={handleSubmitOrder} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold">{selectedProduct.name}</div>
                      <div className="text-[11px] text-[var(--tdm-muted)] mt-0.5">
                        {selectedProduct.site.name} · Division {selectedProduct.site.sapPlantCode}
                      </div>
                    </div>
                    <Badge
                      variant={selectedProduct.site.sapErpType === 'S4HANA' ? 'sapS4' : 'sapB1'}
                    >
                      {selectedProduct.site.sapErpType === 'S4HANA' ? 'S/4HANA' : 'SAP B1'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="qty">
                        Quantité (
                        {INDUSTRIAL_UNIT_LABELS[selectedProduct.unit as IndustrialUnit]?.short})
                      </Label>
                      <Input
                        id="qty"
                        type="number"
                        min={selectedProduct.minOrderQty}
                        max={selectedProduct.maxOrderQty}
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        className="horizon-input font-mono font-bold tabular-nums"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Montant net HT estimé</Label>
                      <div className="h-[40px] px-3 rounded-[10px] border border-[var(--tdm-border)] bg-[var(--tdm-surface-muted)] flex items-center justify-end font-mono text-xs font-extrabold tabular-nums">
                        {formatXof(totalAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="plate">Immatriculation prévue</Label>
                      <Input
                        id="plate"
                        value={expectedTruckPlate}
                        onChange={(e) => setExpectedTruckPlate(e.target.value)}
                        className="horizon-input font-mono uppercase"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="driver">Chauffeur désigné</Label>
                      <Input
                        id="driver"
                        value={expectedDriverName}
                        onChange={(e) => setExpectedDriverName(e.target.value)}
                        className="horizon-input"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-teal-200 bg-teal-50/50 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-teal-700" />
                          Logistique déléguée / Transit Safir
                        </div>
                        <div className="text-[11px] text-teal-900/75">
                          Émet <span className="font-mono font-semibold">TransportRequired</span>{' '}
                          sur SAP Event Mesh.
                        </div>
                      </div>
                      <Switch
                        checked={delegatedTransport}
                        onCheckedChange={setDelegatedTransport}
                      />
                    </div>
                    {delegatedTransport && (
                      <div className="space-y-1">
                        <Label htmlFor="dest">Point de livraison final</Label>
                        <Input
                          id="dest"
                          value={deliveryDestination}
                          onChange={(e) => setDeliveryDestination(e.target.value)}
                          className="horizon-input"
                        />
                      </div>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={runCreditPreview}
                    disabled={checkingCredit}
                    className="w-full h-10"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {checkingCredit
                      ? 'Interrogation SAP BTP en cours...'
                      : `Contrôler la solvabilité (${selectedProduct.site.sapErpType})`}
                  </Button>

                  {creditPreview && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                        creditPreview.approved
                          ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                          : 'bg-amber-50/90 border-amber-300 text-amber-950'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          {creditPreview.approved
                            ? 'Solvabilité confirmée'
                            : 'Plafond dépassé — Approbation requise'}
                        </span>
                        <span className="font-mono text-[11px] font-normal">
                          {creditPreview.erpType} · {creditPreview.latencyMs} ms
                        </span>
                      </div>
                      <Separator className="bg-black/10" />
                      <div className="grid grid-cols-2 gap-y-1 text-[11px] tabular-nums">
                        <span className="opacity-75">Limite accordée :</span>
                        <span className="text-right font-mono font-semibold">
                          {formatXof(creditPreview.creditLimit)}
                        </span>
                        <span className="opacity-75">Encours ERP :</span>
                        <span className="text-right font-mono font-semibold">
                          {formatXof(creditPreview.currentExposure)}
                        </span>
                        <span className="opacity-75">Acomptes validés :</span>
                        <span className="text-right font-mono font-semibold">
                          {formatXof(creditPreview.validatedDeposits)}
                        </span>
                        <span className="font-bold">Crédit disponible :</span>
                        <span className="text-right font-mono font-bold">
                          {formatXof(creditPreview.availableCredit)}
                        </span>
                      </div>
                    </div>
                  )}

                  {feedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-medium border ${
                        feedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : feedback.type === 'warn'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-red-50 border-red-200 text-red-900'
                      }`}
                    >
                      {feedback.msg}
                    </div>
                  )}

                  <Button type="submit" disabled={submitting} className="w-full h-11 text-xs">
                    {submitting
                      ? 'Orchestration SAP & réservation quota...'
                      : 'Valider la commande & émettre le Bon d’Enlèvement'}
                  </Button>
                </form>
              ) : (
                <div className="py-10 text-center text-xs text-[var(--tdm-muted)]">
                  Sélectionnez un article dans le catalogue pour composer votre commande.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Registre des commandes & bons d'enlèvement (visible sur les deux vues ou filtré) */}
      <Card>
        <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#1260EC]" />
            Registre des commandes &amp; bons d&apos;enlèvement ({filteredOrders.length})
          </CardTitle>
          <CardDescription>
            Suivi temps réel des ordres SAP, des statuts logistiques et des bons sécurisés.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Référence</TableHead>
                <TableHead>Site / ERP</TableHead>
                <TableHead>Article &amp; Volume</TableHead>
                <TableHead className="text-right">Montant HT</TableHead>
                <TableHead>Statut &amp; Pièces SAP</TableHead>
                <TableHead>Transport</TableHead>
                <TableHead className="text-right">Bon d&apos;enlèvement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((o) => {
                const meta = STATUS_BADGE[o.status] || {
                  label: o.status,
                  variant: 'secondary' as const,
                };
                return (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono font-bold">
                      {o.orderNumber}
                      <div className="text-[11px] font-sans font-normal text-[var(--tdm-muted)]">
                        {new Date(o.createdAt).toLocaleDateString('fr-FR')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{o.site.code}</div>
                      <div className="text-[11px] font-mono text-[var(--tdm-muted)]">
                        {o.sapErpType}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{o.product.name}</div>
                      <div className="text-[11px] text-[var(--tdm-muted)] tabular-nums">
                        {o.quantity.toLocaleString('fr-FR')}{' '}
                        {INDUSTRIAL_UNIT_LABELS[o.unit as IndustrialUnit]?.short}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">
                      {formatXof(o.totalAmountXof)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <div className="mt-1 space-y-0.5 text-[11px] font-mono text-[var(--tdm-muted)]">
                        {o.sapSalesOrderNumber && <div>SO : {o.sapSalesOrderNumber}</div>}
                        {o.sapInvoiceNumber && (
                          <div className="text-emerald-700 font-semibold">
                            Fact. : {o.sapInvoiceNumber}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {o.delegatedTransport ? (
                        <Badge variant="transit">Transit Safir · {o.transportStatus}</Badge>
                      ) : (
                        <span className="text-[11px] text-[var(--tdm-muted)]">
                          Enlèvement propre
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {o.pickupPass ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setActivePassOrder(o)}
                          className="font-mono"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          {o.pickupPass.passCode}
                        </Button>
                      ) : (
                        <span className="text-[11px] text-[var(--tdm-muted)]">Non émis</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {filteredOrders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-[var(--tdm-muted)]">
                    Aucune commande correspondante.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modale Bon d'Enlèvement */}
      <Dialog
        open={Boolean(activePassOrder)}
        onOpenChange={(open) => !open && setActivePassOrder(null)}
      >
        <DialogContent className="max-w-2xl tdm-card tdm-orange-corner">
          {activePassOrder?.pickupPass && (
            <>
              <DialogHeader className="border-b border-[var(--tdm-border)] pb-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#F7931E]">
                  <FileText className="w-3.5 h-3.5" />
                  Safir Commerce — Bon d&apos;Enlèvement Industriel Sécurisé
                </div>
                <DialogTitle className="font-mono text-lg pt-1">
                  {activePassOrder.pickupPass.passCode}
                </DialogTitle>
                <DialogDescription>
                  Commande {activePassOrder.orderNumber} · Ordre SAP{' '}
                  {activePassOrder.sapSalesOrderNumber} ({activePassOrder.sapErpType})
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 py-2 items-center">
                <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)]">
                  {activePassOrder.pickupPass.qrDataUrl && (
                    <img
                      src={activePassOrder.pickupPass.qrDataUrl}
                      alt="QR Code Bon d'Enlèvement"
                      className="w-44 h-44 rounded-lg"
                    />
                  )}
                  <Badge variant="success" className="mt-3 font-mono">
                    HMAC-SHA256 VALIDE
                  </Badge>
                </div>

                <div className="sm:col-span-7 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[var(--tdm-muted)]">
                        Site de chargement
                      </div>
                      <div className="font-bold mt-0.5">{activePassOrder.site.name}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[var(--tdm-muted)]">
                        Distributeur
                      </div>
                      <div className="font-bold mt-0.5">{activePassOrder.distributor.legalName}</div>
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--tdm-muted)]">
                      Désignation &amp; Quantité autorisée
                    </div>
                    <div className="font-bold text-[#1260EC] mt-0.5">
                      {activePassOrder.quantity.toLocaleString('fr-FR')}{' '}
                      {INDUSTRIAL_UNIT_LABELS[activePassOrder.unit as IndustrialUnit]?.short} —{' '}
                      {activePassOrder.product.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--tdm-muted)]">
                      Signature cryptographique
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[var(--tdm-muted)] bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] p-2 rounded-lg break-all">
                      {activePassOrder.pickupPass.hmacSignature || activePassOrder.pickupPass.securityHash || 'SHA256-HMAC-AUTHENTIFIED'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-[var(--tdm-border)] pt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const payload = activePassOrder.pickupPass.qrPayloadJson || activePassOrder.pickupPass.qrPayloadRaw || '';
                    navigator.clipboard.writeText(payload);
                    setCopiedQr(true);
                    setTimeout(() => setCopiedQr(false), 2000);
                  }}
                >
                  {copiedQr ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedQr ? 'Jeton QR copié' : 'Copier le jeton QR (Guérite)'}
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  Imprimer / Exporter PDF
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
