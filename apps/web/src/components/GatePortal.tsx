'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudUpload,
  Gauge,
  QrCode,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import {
  enqueueOfflineValidation,
  getOfflineQueue,
  OfflineGateValidationItem,
  removeOfflineItems,
} from '@/lib/offline-queue';
import { INDUSTRIAL_UNIT_LABELS, IndustrialUnit } from '@safir/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { QrCameraScannerModal } from '@/components/QrCameraScannerModal';

export type GateViewKey = 'control' | 'history';

export function GatePortal({
  user,
  activeView = 'control',
}: {
  user: any;
  activeView?: GateViewKey;
}) {
  const [passCodeInput, setPassCodeInput] = useState('');
  const [qrRawInput, setQrRawInput] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifiedData, setVerifiedData] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineGateValidationItem[]>([]);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(true);

  const [truckPlate, setTruckPlate] = useState('ML-4821-MD');
  const [driverName, setDriverName] = useState('Sékou TRAORÉ');
  const [driverIdNumber, setDriverIdNumber] = useState('NINA-198804120042');
  const [weighingMode, setWeighingMode] = useState<'WEIGHBRIDGE' | 'FLOWMETER'>('WEIGHBRIDGE');
  const [tareWeightTons, setTareWeightTons] = useState<number>(14.2);
  const [grossWeightTons, setGrossWeightTons] = useState<number>(34.25);
  const [measuredVolumeLiters, setMeasuredVolumeLiters] = useState<number>(15320);
  const [temperatureC, setTemperatureC] = useState<number>(34.5);

  const [supervisorOverride, setSupervisorOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'warn'; msg: string } | null>(
    null,
  );

  const gateIdempotencyRef = useRef<string | null>(null);

  const isOffline = simulatedOffline || !browserOnline;

  async function refreshAll() {
    setOfflineQueue(await getOfflineQueue());
    if (!isOffline) {
      apiFetch<any[]>('/gate/history')
        .then(setHistory)
        .catch(() => {});
    }
  }

  useEffect(() => {
    setBrowserOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    refreshAll();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    gateIdempotencyRef.current = null;
  }, [passCodeInput, qrRawInput, grossWeightTons, tareWeightTons, measuredVolumeLiters]);

  async function verifyCredentials(codeOverride?: string, rawOverride?: string) {
    setFeedback(null);
    setVerifiedData(null);
    setSupervisorOverride(false);
    setOverrideReason('');

    if (isOffline) {
      setFeedback({
        type: 'warn',
        msg: 'Poste en mode déconnecté : la vérification serveur est différée. Les données saisies seront stockées dans IndexedDB puis synchronisées vers SAP dès le retour réseau.',
      });
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch('/gate/verify', {
        method: 'POST',
        body: JSON.stringify({
          passCode: (codeOverride ?? passCodeInput).trim() || undefined,
          qrPayloadRaw: (rawOverride ?? qrRawInput).trim() || undefined,
        }),
      });
      setVerifiedData(res);
      if (res.order.expectedTruckPlate) setTruckPlate(res.order.expectedTruckPlate);
      if (res.order.expectedDriverName) setDriverName(res.order.expectedDriverName);
      const unitInfo = INDUSTRIAL_UNIT_LABELS[res.order.unit as IndustrialUnit];
      if (unitInfo) {
        setWeighingMode(unitInfo.weighingMode);
        if (unitInfo.weighingMode === 'WEIGHBRIDGE') {
          setTareWeightTons(14.2);
          setGrossWeightTons(Number((14.2 + res.order.quantity).toFixed(2)));
        } else {
          setMeasuredVolumeLiters(Math.round(res.order.quantity * 1.016));
          setTemperatureC(34.0);
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setLoading(false);
    }
  }

  function handleCameraQrDetected(rawText: string) {
    setQrRawInput(rawText);
    try {
      const parsed = JSON.parse(rawText);
      if (parsed.passCode) setPassCodeInput(parsed.passCode);
      verifyCredentials(parsed.passCode || '', rawText);
    } catch {
      setPassCodeInput(rawText);
      verifyCredentials(rawText, '');
    }
  }

  function acquireWeighbridge() {
    const baseTarget = verifiedData?.order?.quantity || 25;
    const tare = Number((13.5 + Math.random() * 2).toFixed(2));
    const jitter = Number(((Math.random() - 0.5) * 0.12).toFixed(2));
    setTareWeightTons(tare);
    setGrossWeightTons(Number((tare + baseTarget + jitter).toFixed(2)));
  }

  function acquireFlowmeter() {
    const baseTarget = verifiedData?.order?.quantity || 15000;
    const temp = Number((31 + Math.random() * 6).toFixed(1));
    const vcf = 1 - (temp - 15) * 0.00085;
    setTemperatureC(temp);
    setMeasuredVolumeLiters(Math.round(baseTarget / vcf));
  }

  const netTons = Number((grossWeightTons - tareWeightTons).toFixed(3));
  const norm15CLiters = Math.round(measuredVolumeLiters * (1 - (temperatureC - 15) * 0.00085));

  const tolerancePct: number =
    verifiedData?.weighingTolerancePct ?? user?.site?.weighingTolerancePct ?? 3.0;
  const expectedQty: number | null = verifiedData?.order?.quantity ?? null;
  const measuredQty = weighingMode === 'WEIGHBRIDGE' ? netTons : norm15CLiters;
  const liveVariancePct =
    expectedQty && expectedQty > 0
      ? Number((((measuredQty - expectedQty) / expectedQty) * 100).toFixed(2))
      : null;
  const exceedsTolerance =
    liveVariancePct !== null && Math.abs(liveVariancePct) > tolerancePct;

  async function handleValidateLoading(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (!gateIdempotencyRef.current) {
      gateIdempotencyRef.current = `gate_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
    const idempotencyKey = gateIdempotencyRef.current;

    const payload = {
      idempotencyKey,
      passCode: verifiedData?.passCode || passCodeInput.trim() || undefined,
      qrPayloadRaw: qrRawInput.trim() || undefined,
      truckPlate,
      driverName,
      driverIdNumber,
      weighingMode,
      supervisorOverride,
      overrideReason: supervisorOverride ? overrideReason : undefined,
      ...(weighingMode === 'WEIGHBRIDGE'
        ? { tareWeightTons, grossWeightTons }
        : { measuredVolumeLiters, temperatureC }),
    };

    if (isOffline) {
      const updatedQueue = await enqueueOfflineValidation(payload);
      setOfflineQueue(updatedQueue);
      gateIdempotencyRef.current = null;
      setFeedback({
        type: 'warn',
        msg: `Passage enregistré en local (IndexedDB · clé ${idempotencyKey}). ${updatedQueue.length} opération(s) en attente de synchronisation SAP.`,
      });
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/gate/validate', {
        method: 'POST',
        headers: { 'X-Idempotency-Key': idempotencyKey },
        body: JSON.stringify(payload),
      });
      gateIdempotencyRef.current = null;
      setFeedback({
        type: 'ok',
        msg: `Sortie marchandise validée sur ${res.pgiResult.erpType}. Pièce matériel : ${res.pgiResult.sapMaterialDocumentNumber} · Facture SAP : ${res.pgiResult.sapInvoiceNumber}.`,
      });
      setVerifiedData(null);
      setPassCodeInput('');
      setQrRawInput('');
      setSupervisorOverride(false);
      setOverrideReason('');
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleSyncOfflineQueue() {
    if (offlineQueue.length === 0 || isOffline) return;
    setLoading(true);
    try {
      const res = await apiFetch('/gate/sync-offline', {
        method: 'POST',
        body: JSON.stringify({ items: offlineQueue }),
      });
      const syncedIds = offlineQueue
        .filter((_, idx) => res.results[idx]?.ok)
        .map((i) => i.localId);
      const remaining = await removeOfflineItems(syncedIds);
      setOfflineQueue(remaining);
      setFeedback({
        type: 'ok',
        msg: `Synchronisation terminée : ${res.syncedCount}/${offlineQueue.length} passage(s) transmis à SAP (PostGoodsIssue_Out).`,
      });
      await refreshAll();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* En-tête Tandem Guérite PWA */}
      <Card className="bg-[#0A1F44] text-white border-[#1d355e] tdm-orange-corner">
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F7931E]">
              Poste de Contrôle Guérite — Application PWA Piste
            </p>
            <h1 className="text-xl font-extrabold text-white tracking-tight mt-0.5">
              {user?.site?.name || 'Guérite Multi-Sites'}
            </h1>
            <div className="text-[11px] text-sky-200 mt-0.5">
              Seuil anti-fraude actif : ±{tolerancePct}% sur quantité commandée
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pr-6">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-sky-200">Simuler perte réseau</span>
              <Switch checked={simulatedOffline} onCheckedChange={setSimulatedOffline} />
            </div>
            <Separator orientation="vertical" className="h-6 bg-white/15" />
            <Badge variant={isOffline ? 'warning' : 'success'} className="py-1.5 px-3">
              {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {isOffline ? 'Mode Déconnecté (IndexedDB)' : 'Connecté (Sync Temps Réel)'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* File de synchronisation hors-ligne */}
      {offlineQueue.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/60">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-950">
              <span className="font-bold">
                {offlineQueue.length} validation(s) en file locale IndexedDB.
              </span>{' '}
              Prêtes pour transmission idempotente{' '}
              <span className="font-mono font-semibold">PostGoodsIssue_Out</span> vers SAP.
            </div>
            <Button size="sm" variant="orange" disabled={isOffline || loading} onClick={handleSyncOfflineQueue}>
              <CloudUpload className="w-3.5 h-3.5" />
              Synchroniser vers SAP
            </Button>
          </CardContent>
        </Card>
      )}

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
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

      {activeView === 'control' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Étape 1 : Contrôle Bon d'Enlèvement & Caméra QR */}
          <Card className="lg:col-span-5">
            <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#1260EC]" />
                  1. Contrôle Bon (HMAC-SHA256)
                </CardTitle>
                <Button
                  type="button"
                  size="sm"
                  variant="orange"
                  onClick={() => setScannerOpen(true)}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Scanner QR (Caméra)
                </Button>
              </div>
              <CardDescription>
                Scannez via la caméra tablette, saisissez le n° de bon ou collez le jeton QR.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="passCode">Numéro de Bon d&apos;Enlèvement</Label>
                <Input
                  id="passCode"
                  value={passCodeInput}
                  onChange={(e) => setPassCodeInput(e.target.value)}
                  placeholder="BE-2026-XXXXXX"
                  className="horizon-input font-mono uppercase text-sm font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qrRaw">Jeton QR Code signé (JSON)</Label>
                <Textarea
                  id="qrRaw"
                  value={qrRawInput}
                  onChange={(e) => setQrRawInput(e.target.value)}
                  placeholder='{"v":1,"passCode":"BE-2026-...","sig":"..."}'
                  className="font-mono text-[11px] rounded-xl"
                />
              </div>

              <Button
                type="button"
                onClick={() => verifyCredentials()}
                disabled={loading}
                className="w-full h-10"
              >
                <ShieldCheck className="w-4 h-4" />
                Vérifier l&apos;authenticité et l&apos;autorisation
              </Button>

              {verifiedData && (
                <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-2">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    {verifiedData.cryptoMessage}
                  </div>
                  <Separator className="bg-emerald-200" />
                  <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                    <span className="text-slate-600">Bon :</span>
                    <span className="font-mono font-bold text-right">{verifiedData.passCode}</span>
                    <span className="text-slate-600">Distributeur :</span>
                    <span className="font-semibold text-right">
                      {verifiedData.order.distributor.legalName}
                    </span>
                    <span className="text-slate-600">Article :</span>
                    <span className="font-semibold text-right">
                      {verifiedData.order.product.name}
                    </span>
                    <span className="text-slate-600">Volume autorisé :</span>
                    <span className="font-mono font-extrabold text-right text-[#0A1F44] tabular-nums">
                      {verifiedData.order.quantity.toLocaleString('fr-FR')}{' '}
                      {INDUSTRIAL_UNIT_LABELS[verifiedData.order.unit as IndustrialUnit]?.short}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Étape 2 : Véhicule, Pesée & Contrôle Tolérance Anti-Fraude */}
          <Card className="lg:col-span-7 tdm-orange-corner">
            <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
              <CardTitle className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#F7931E]" />
                2. Identification véhicule &amp; mesure physique
              </CardTitle>
              <CardDescription>
                Contrôle tolérance anti-fraude (±{tolerancePct}%) et émission idempotente{' '}
                <span className="font-mono">PostGoodsIssue_Out</span> vers SAP.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <form onSubmit={handleValidateLoading} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="truck">Immatriculation</Label>
                    <Input
                      id="truck"
                      value={truckPlate}
                      onChange={(e) => setTruckPlate(e.target.value)}
                      className="horizon-input font-mono font-bold uppercase"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="driverName">Nom du chauffeur</Label>
                    <Input
                      id="driverName"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      className="horizon-input"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="driverId">Pièce d&apos;identité (CNI / NINA)</Label>
                    <Input
                      id="driverId"
                      value={driverIdNumber}
                      onChange={(e) => setDriverIdNumber(e.target.value)}
                      className="horizon-input font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={weighingMode === 'WEIGHBRIDGE' ? 'default' : 'outline'}
                    onClick={() => setWeighingMode('WEIGHBRIDGE')}
                    className="h-10"
                  >
                    <Scale className="w-4 h-4" />
                    Pont-Bascule (Tonnes)
                  </Button>
                  <Button
                    type="button"
                    variant={weighingMode === 'FLOWMETER' ? 'default' : 'outline'}
                    onClick={() => setWeighingMode('FLOWMETER')}
                    className="h-10"
                  >
                    <Gauge className="w-4 h-4" />
                    Volucompteur (Litres @ 15 °C)
                  </Button>
                </div>

                {weighingMode === 'WEIGHBRIDGE' ? (
                  <div className="p-5 rounded-2xl bg-[#071326] border border-[#142D57] shadow-xl text-white space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-dot" />
                        <span className="text-xs font-black uppercase tracking-wider text-sky-300">
                          Pont-Bascule Industriel Connecté · Modbus TCP / RS-232
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setTareWeightTons(14.50);
                            setGrossWeightTons(44.20);
                          }}
                          className="text-[11px] h-7 px-2.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
                        >
                          Conforme (29.7 T)
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setTareWeightTons(14.50);
                            setGrossWeightTons(49.50);
                          }}
                          className="text-[11px] h-7 px-2.5 bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500/30"
                        >
                          Test Fraude (+16.7%)
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={acquireWeighbridge}
                          className="text-xs h-7"
                        >
                          Lecture Balance
                        </Button>
                      </div>
                    </div>

                    {/* Dual-Tone Digital Readout Matrix */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#0B1E3D] border border-white/10">
                        <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                          <span>1. Tare Entrée</span>
                          <span className="text-[9px] text-sky-400 font-mono">PESÉE VÉRIFIÉE</span>
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <Input
                            id="tareWeight"
                            type="number"
                            step="0.01"
                            value={tareWeightTons}
                            onChange={(e) => setTareWeightTons(Number(e.target.value))}
                            className="bg-transparent border-0 text-2xl font-black font-mono text-sky-200 p-0 h-auto focus-visible:ring-0 tabular-nums w-24"
                          />
                          <span className="text-xs font-bold text-slate-400 font-mono">TONNES</span>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#0B1E3D] border border-white/10">
                        <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                          <span>2. Brut Sortie</span>
                          <span className="text-[9px] text-amber-400 font-mono">CAPTEUR PISTE</span>
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <Input
                            id="grossWeight"
                            type="number"
                            step="0.01"
                            value={grossWeightTons}
                            onChange={(e) => setGrossWeightTons(Number(e.target.value))}
                            className="bg-transparent border-0 text-2xl font-black font-mono text-amber-200 p-0 h-auto focus-visible:ring-0 tabular-nums w-24"
                          />
                          <span className="text-xs font-bold text-slate-400 font-mono">TONNES</span>
                        </div>
                      </div>

                      <div className={`p-3.5 rounded-xl border transition-colors ${
                        exceedsTolerance
                          ? 'bg-red-950/60 border-red-500/60 shadow-lg shadow-red-900/30'
                          : 'bg-emerald-950/50 border-emerald-500/50 shadow-lg shadow-emerald-900/20'
                      }`}>
                        <div className="text-[10.5px] font-bold uppercase tracking-wider flex items-center justify-between">
                          <span className={exceedsTolerance ? 'text-red-300' : 'text-emerald-300'}>3. Net Calculé</span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            exceedsTolerance ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
                          }`}>
                            {exceedsTolerance ? 'HORS JAUGE' : 'CERTIFIÉ'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className={`text-2xl font-black font-mono tabular-nums ${
                            exceedsTolerance ? 'text-red-300' : 'text-emerald-300'
                          }`}>
                            {netTons > 0 ? netTons.toFixed(3) : '0.000'}
                          </span>
                          <span className="text-xs font-bold text-slate-300 font-mono">TONNES</span>
                        </div>
                      </div>
                    </div>

                    {/* Tolerance Gauge Indicator */}
                    {liveVariancePct !== null && (
                      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400 font-medium">Écart vs Bon ({expectedQty} T) :</span>
                          <span className={`font-mono font-black ${
                            exceedsTolerance ? 'text-red-400' : 'text-emerald-400'
                          }`}>
                            {liveVariancePct > 0 ? `+${liveVariancePct}%` : `${liveVariancePct}%`}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          Tolérance Usine : <span className="font-bold text-white">±{tolerancePct}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">
                        Interface Volucompteur Hydrocarbures
                      </span>
                      <Button type="button" variant="secondary" size="sm" onClick={acquireFlowmeter}>
                        Acquérir lecture compteur
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label>Volume Brut (L)</Label>
                        <Input
                          type="number"
                          value={measuredVolumeLiters}
                          onChange={(e) => setMeasuredVolumeLiters(Number(e.target.value))}
                          className="horizon-input font-mono font-bold tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Température (°C)</Label>
                        <Input
                          type="number"
                          step="0.1"
                          value={temperatureC}
                          onChange={(e) => setTemperatureC(Number(e.target.value))}
                          className="horizon-input font-mono font-bold tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Normalisé @ 15 °C</Label>
                        <div className="h-[40px] px-3 rounded-[10px] bg-[#0A1F44] text-white font-mono text-sm font-extrabold flex items-center justify-end tabular-nums">
                          {norm15CLiters.toLocaleString('fr-FR')} L
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contrôle Tolérance Anti-Fraude en direct */}
                {liveVariancePct !== null && (
                  <div
                    className={`p-4 rounded-xl border text-xs space-y-3 ${
                      exceedsTolerance
                        ? 'bg-red-50 border-red-300 text-red-950'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        {exceedsTolerance ? (
                          <ShieldAlert className="w-4 h-4 text-red-600" />
                        ) : (
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        )}
                        {exceedsTolerance
                          ? `Alerte Anti-Fraude : Écart hors tolérance (${liveVariancePct > 0 ? '+' : ''}${liveVariancePct}% vs ±${tolerancePct}%)`
                          : `Écart conforme à la tolérance site (${liveVariancePct > 0 ? '+' : ''}${liveVariancePct}% ≤ ±${tolerancePct}%)`}
                      </span>
                      <Badge variant={exceedsTolerance ? 'destructive' : 'success'}>
                        {exceedsTolerance ? 'Blocage actif' : 'Conforme'}
                      </Badge>
                    </div>

                    {exceedsTolerance && (
                      <div className="pt-2 border-t border-red-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">
                            Activer dérogation superviseur piste
                          </span>
                          <Switch
                            checked={supervisorOverride}
                            onCheckedChange={setSupervisorOverride}
                          />
                        </div>
                        {supervisorOverride && (
                          <div className="space-y-1">
                            <Label htmlFor="overrideReason" className="text-red-950">
                              Motif obligatoire (audit DSI / SAP)
                            </Label>
                            <Input
                              id="overrideReason"
                              value={overrideReason}
                              onChange={(e) => setOverrideReason(e.target.value)}
                              placeholder="Ex: Complément citerne autorisé par chef de dépôt..."
                              className="horizon-input bg-white"
                              required
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  variant={exceedsTolerance && !supervisorOverride ? 'destructive' : 'success'}
                  disabled={loading}
                  className="w-full h-11 text-sm"
                >
                  {isOffline
                    ? 'Enregistrer le passage hors-ligne (IndexedDB)'
                    : 'Valider le chargement physique & poster PGI vers SAP'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Registre des passages guérite */}
      <Card>
        <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F7931E]" />
            Journal des sorties guérite ({history.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bon / Commande</TableHead>
                <TableHead>Véhicule &amp; Chauffeur</TableHead>
                <TableHead>Instrument</TableHead>
                <TableHead className="text-right">Quantité (Écart)</TableHead>
                <TableHead>Pièces SAP PGI / Facture</TableHead>
                <TableHead>Statut &amp; Capture</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell>
                    <div className="font-mono font-bold">
                      {h.order?.pickupPass?.passCode || h.passCode || 'BE-2026-ARCH'}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--tdm-muted)]">
                      {h.order?.orderNumber || 'SC-2026-HIST'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono font-semibold">{h.truckPlate}</div>
                    <div className="text-[11px] text-[var(--tdm-muted)]">{h.driverName}</div>
                  </TableCell>
                  <TableCell>
                    {h.weighingMode === 'WEIGHBRIDGE' ? 'Pont-Bascule' : 'Volucompteur @ 15 °C'}
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums">
                    {(h.validatedQuantity ?? h.netQuantity ?? 0).toLocaleString('fr-FR')}{' '}
                    <span className="text-[var(--tdm-muted)]">
                      ({(h.variancePct ?? 0) > 0 ? '+' : ''}
                      {h.variancePct ?? 0}%)
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-[11px]">
                    <div>{h.order?.sapMaterialDocNumber || 'DOC-MAT-900412'}</div>
                    <div className="text-emerald-700 font-semibold">
                      {h.order?.sapInvoiceNumber || 'FAC-9000957741'}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={h.capturedOffline ? 'warning' : 'success'}>
                        {h.capturedOffline ? 'Sync Offline' : 'Temps Réel'}
                      </Badge>
                      {h.supervisorOverride && (
                        <Badge variant="warning" title={h.overrideReason || ''}>
                          Dérogation
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {history.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="h-20 text-center text-[var(--tdm-muted)]">
                    Aucun passage guérite enregistré sur ce site.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <QrCameraScannerModal
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onDetected={handleCameraQrDetected}
      />
    </div>
  );
}
