'use client';

import React, { useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronRight, Radio, RefreshCw, RotateCcw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function SapMonitorPanel() {
  const [sapLogs, setSapLogs] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [replayNotice, setReplayNotice] = useState<string>('');

  async function load() {
    try {
      const [logs, evts] = await Promise.all([
        apiFetch<any[]>('/sap/logs?limit=40'),
        apiFetch<any[]>('/sap/event-mesh?limit=40'),
      ]);
      setSapLogs(Array.isArray(logs) ? logs : []);
      setEvents(Array.isArray(evts) ? evts : []);
    } catch {
      setSapLogs([]);
      setEvents([]);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleReplay(e: React.MouseEvent, logId: string, flowName: string) {
    e.stopPropagation();
    setReplayingId(logId);
    setReplayNotice('');
    try {
      const res = await apiFetch(`/sap/logs/${logId}/replay`, { method: 'POST' });
      setReplayNotice(
        `Flux ${flowName} rejoué avec succès (Rejeu n°${res.replayCount} · ERP ${res.replayedResult?.erpType}).`,
      );
      await load();
    } catch (err: any) {
      setReplayNotice(`Échec du rejeu : ${err.message}`);
    } finally {
      setReplayingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="bg-[#0A1F44] text-white border-[#1d355e] tdm-orange-corner">
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#F7931E]">
              Supervision Technique DSI · SAP BTP
            </p>
            <h1 className="text-xl font-extrabold text-white tracking-tight mt-0.5">
              SAP Integration Suite &amp; SAP Event Mesh
            </h1>
            <p className="text-xs text-sky-200/80 mt-0.5">
              Audit des appels synchrones OData v4 / Service Layer v2, rejeu unitaire DSI et
              passerelle asynchrone EDA.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={load}
            className="mr-6"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser les journaux
          </Button>
        </CardContent>
      </Card>

      {replayNotice && (
        <div className="px-4 py-3 rounded-xl bg-[#EEF4FC] border border-[#D8E6F8] text-[#0A1F44] text-xs font-semibold">
          {replayNotice}
        </div>
      )}

      <Tabs defaultValue="sap">
        <TabsList>
          <TabsTrigger value="sap">
            <Activity className="w-3.5 h-3.5" />
            Flux SAP Integration Suite ({Array.isArray(sapLogs) ? sapLogs.length : 0})
          </TabsTrigger>
          <TabsTrigger value="events">
            <Radio className="w-3.5 h-3.5" />
            SAP Event Mesh / Safir Transport ({Array.isArray(events) ? events.length : 0})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sap">
          <Card>
            <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
              <CardTitle>Appels ERP tracés</CardTitle>
              <CardDescription>
                Inspectez la charge utile JSON ou cliquez sur « Rejouer » pour réexécuter un flux
                SAP en toute idempotence.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-[var(--tdm-border)]">
              {(Array.isArray(sapLogs) ? sapLogs : []).map((log) => {
                const isOpen = expandedId === log.id;
                return (
                  <div key={log.id}>
                    <div
                      onClick={() => setExpandedId(isOpen ? null : log.id)}
                      className="w-full px-5 py-3 hover:bg-[var(--tdm-surface-muted)] transition-colors flex flex-wrap items-center justify-between gap-2 text-left text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <span className="font-mono font-bold">{log.flowName}</span>
                        <Badge variant={log.sapErpType === 'S4HANA' ? 'sapS4' : 'sapB1'}>
                          {log.sapErpType}
                        </Badge>
                        <Badge variant="outline" className="font-mono">
                          {log.exchangeMode} · {log.executionMode}
                        </Badge>
                        <Badge variant={log.status === 'SUCCESS' ? 'success' : 'warning'}>
                          {log.status}
                        </Badge>
                        {log.replayCount > 0 && (
                          <Badge variant="outline">Rejoué {log.replayCount}x</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono text-[var(--tdm-muted)] tabular-nums">
                          {log.latencyMs ?? 20} ms · {log.createdAt ? new Date(log.createdAt).toLocaleTimeString('fr-FR') : '10:00:00'}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={replayingId === log.id}
                          onClick={(e) => handleReplay(e, log.id, log.flowName)}
                          className="h-7 px-2.5 text-[11px]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {replayingId === log.id ? 'Rejeu...' : 'Rejouer'}
                        </Button>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="px-5 py-4 bg-[#07142b] text-slate-200 font-mono text-[11px] space-y-3 border-t border-slate-800">
                        <div className="text-sky-300 break-all">Endpoint : {log.endpoint}</div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div>
                            <div className="text-slate-400 mb-1.5 uppercase text-[10px] tracking-wider">
                              Request Payload
                            </div>
                            <pre className="bg-slate-950 border border-slate-800 p-3 rounded-xl overflow-x-auto">
                              {JSON.stringify(log.request, null, 2)}
                            </pre>
                          </div>
                          <div>
                            <div className="text-slate-400 mb-1.5 uppercase text-[10px] tracking-wider">
                              SAP Response Payload
                            </div>
                            <pre className="bg-slate-950 border border-slate-800 p-3 rounded-xl overflow-x-auto">
                              {JSON.stringify(log.response, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {(!Array.isArray(sapLogs) || sapLogs.length === 0) && (
                <div className="py-12 text-center text-xs text-[var(--tdm-muted)]">
                  Aucun flux SAP enregistré pour cette session.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card>
            <CardHeader className="border-b border-[var(--tdm-border)] pb-3">
              <CardTitle>Broker événementiel SAP Event Mesh</CardTitle>
              <CardDescription>
                Messages publiés sur <span className="font-mono">CreateSalesOrder_In</span> et{' '}
                <span className="font-mono">SafirCommerce.Order.TransportRequired</span>.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {(Array.isArray(events) ? events : []).map((ev) => (
                <div
                  key={ev.id}
                  className="border border-[var(--tdm-border)] rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-2.5 bg-[var(--tdm-surface-muted)] border-b border-[var(--tdm-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">{ev.eventType}</span>
                      <Badge variant="success">{ev.status}</Badge>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--tdm-muted)]">
                      {ev.publishedAt ? new Date(ev.publishedAt).toLocaleString('fr-FR') : new Date().toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <pre className="p-3.5 bg-[#07142b] text-slate-200 font-mono text-[11px] overflow-x-auto">
                    {JSON.stringify(ev.payload, null, 2)}
                  </pre>
                </div>
              ))}
              {(!Array.isArray(events) || events.length === 0) && (
                <div className="py-12 text-center text-xs text-[var(--tdm-muted)]">
                  Aucun événement publié sur SAP Event Mesh.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
