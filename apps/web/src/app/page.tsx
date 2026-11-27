'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Database,
  Globe,
  History,
  LogOut,
  Moon,
  Package,
  QrCode,
  Search,
  Server,
  ShieldCheck,
  Sliders,
  Sun,
  Users,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from '@/lib/api';
import SafirLogo from '@/components/SafirLogo';
import { LoginScreen } from '@/components/LoginScreen';
import { DistributorPortal, DistributorViewKey } from '@/components/DistributorPortal';
import { AdminPortal, AdminViewKey } from '@/components/AdminPortal';
import { GatePortal, GateViewKey } from '@/components/GatePortal';
import { SapMonitorPanel } from '@/components/SapMonitorPanel';
import { Skeleton } from '@/components/ui/skeleton';

const SHELL_COPY = {
  FR: {
    searchPlaceholder: 'Rechercher commande, SKU, bon BE...',
    collapseMenu: 'Réduire le menu',
    expandMenu: 'Déplier le menu',
    logout: 'Déconnexion',
    sessionExpired: 'Votre session a expiré. Veuillez vous reconnecter.',
    sapConsoleTitle: 'Console SAP & Event Mesh',
    toggleTheme: 'Basculer le thème clair ou sombre',
    toggleLang: 'Changer de langue (FR/EN)',
    roles: {
      ADMIN_USINE: 'Direction Usine · SAP',
      DISTRIBUTEUR: 'Distributeur Agréé B2B',
      AGENT_GUERITE: 'Agent Guérite PWA',
    },
    groups: {
      ADMIN_USINE: 'DIRECTION USINE',
      DISTRIBUTEUR: 'ESPACE DISTRIBUTEUR B2B',
      AGENT_GUERITE: 'POSTE GUÉRITE PWA',
    },
    nav: {
      analytics: 'Pilotage & Analytique',
      quotas: 'Quotas DAE',
      habilitations: 'Habilitations B2B',
      sap: 'Connecteur SAP & Seuil',
      stocks: 'Stocks & Catalogue',
      catalog: 'Catalogue & Commandes',
      orders: 'Bons d’Enlèvement QR',
      control: 'Contrôle QR & Pesée',
      history: 'Journal Sorties Guérite',
      sap_monitor: 'Console SAP & Event Mesh',
    },
  },
  EN: {
    searchPlaceholder: 'Search order, SKU, pass BE...',
    collapseMenu: 'Collapse menu',
    expandMenu: 'Expand menu',
    logout: 'Sign out',
    sessionExpired: 'Your session has expired. Please sign in again.',
    sapConsoleTitle: 'SAP & Event Mesh Console',
    toggleTheme: 'Toggle light or dark theme',
    toggleLang: 'Switch language (FR/EN)',
    roles: {
      ADMIN_USINE: 'Plant Direction · SAP',
      DISTRIBUTEUR: 'Authorized B2B Distributor',
      AGENT_GUERITE: 'Gate PWA Operator',
    },
    groups: {
      ADMIN_USINE: 'PLANT MANAGEMENT',
      DISTRIBUTEUR: 'B2B DISTRIBUTOR PORTAL',
      AGENT_GUERITE: 'GATE CONTROL PWA',
    },
    nav: {
      analytics: 'Executive Analytics',
      quotas: 'DAE Quotas',
      habilitations: 'B2B Authorizations',
      sap: 'SAP Connector & Threshold',
      stocks: 'Inventory & Catalog',
      catalog: 'Catalog & Orders',
      orders: 'QR Pickup Passes',
      control: 'QR & Weighbridge',
      history: 'Gate Dispatch Log',
      sap_monitor: 'SAP & Event Mesh Console',
    },
  },
} as const;

export default function HomePage() {
  const [user, setUser] = useState<any | null>(null);
  const [booting, setBooting] = useState(true);
  const [demoAccounts, setDemoAccounts] = useState<any[]>([]);
  const [sessionNotice, setSessionNotice] = useState<string>('');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [lang, setLang] = useState<'FR' | 'EN'>('FR');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewKey, setViewKey] = useState<string>('default');
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const copy = SHELL_COPY[lang];

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', next);
    }
  };

  const toggleLanguage = () => {
    const next = lang === 'FR' ? 'EN' : 'FR';
    setLang(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next.toLowerCase();
    }
  };

  const getDefaultViewForRole = (role: string) => {
    if (role === 'ADMIN_USINE') return 'analytics';
    if (role === 'DISTRIBUTEUR') return 'catalog';
    return 'control';
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const onUnauthorized = () => {
      setUser(null);
      setViewKey('default');
      setSessionNotice(SHELL_COPY[lang].sessionExpired);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('safir:unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('safir:unauthorized', onUnauthorized);
    };
  }, [lang]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      } else {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        });
      }
    }

    apiFetch<any[]>('/auth/demo-accounts')
      .then(setDemoAccounts)
      .catch(() => {});

    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiFetch('/auth/me')
      .then((u) => {
        setUser(u);
        setViewKey(getDefaultViewForRole(u.role));
      })
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
  }, []);

  const navConfig = useMemo(() => {
    if (!user) return { groupTitle: '', items: [] as any[] };
    if (user.role === 'ADMIN_USINE') {
      return {
        groupTitle: copy.groups.ADMIN_USINE,
        items: [
          { key: 'analytics', label: copy.nav.analytics, icon: BarChart3 },
          { key: 'quotas', label: copy.nav.quotas, icon: Sliders },
          { key: 'habilitations', label: copy.nav.habilitations, icon: Users },
          { key: 'sap', label: copy.nav.sap, icon: Server },
          { key: 'stocks', label: copy.nav.stocks, icon: Database },
          { key: 'sap_monitor', label: copy.nav.sap_monitor, icon: Activity },
        ],
      };
    }
    if (user.role === 'DISTRIBUTEUR') {
      return {
        groupTitle: copy.groups.DISTRIBUTEUR,
        items: [
          { key: 'catalog', label: copy.nav.catalog, icon: Package },
          { key: 'orders', label: copy.nav.orders, icon: ClipboardList },
          { key: 'sap_monitor', label: copy.nav.sap_monitor, icon: Activity },
        ],
      };
    }
    return {
      groupTitle: copy.groups.AGENT_GUERITE,
      items: [
        { key: 'control', label: copy.nav.control, icon: QrCode },
        { key: 'history', label: copy.nav.history, icon: History },
        { key: 'sap_monitor', label: copy.nav.sap_monitor, icon: Activity },
      ],
    };
  }, [user, copy]);

  async function handleQuickSwitch(email: string) {
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: 'Safir2026!' }),
      });
      setToken(res.accessToken);
      setUser(res.user);
      setViewKey(getDefaultViewForRole(res.user.role));
      setSearchQuery('');
      showToast(`${res.user.fullName}`);
    } catch (err: any) {
      showToast(err.message || 'Impossible de basculer de profil');
    }
  }

  function logout() {
    setToken(null);
    setUser(null);
    setSessionNotice('');
    setViewKey('default');
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
        <div className="w-full max-w-2xl space-y-4">
          <Skeleton className="h-14 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLoggedIn={(u) => {
          setSessionNotice('');
          setUser(u);
          setViewKey(getDefaultViewForRole(u.role));
        }}
        darkMode={darkMode}
        onToggleDark={toggleDarkMode}
        lang={lang}
        onToggleLang={toggleLanguage}
        sessionNotice={sessionNotice}
      />
    );
  }

  const initials = (user.fullName || 'SC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p: string) => p[0]?.toUpperCase())
    .join('');

  const roleSubtitle =
    copy.roles[user.role as keyof typeof copy.roles] || copy.roles.AGENT_GUERITE;

  return (
    <div className="min-h-screen flex bg-[var(--tdm-bg)] text-[var(--tdm-text)]">
      {/* ==================== SIDEBAR TANDEM ==================== */}
      <aside
        aria-label="Navigation principale"
        className={`no-print hidden lg:flex lg:flex-col ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[252px]'
        } tdm-sidebar-gradient text-[#D4E0F2] shrink-0 sticky top-0 h-screen transition-all duration-200 select-none`}
      >
        <div className="px-4 h-[64px] border-b border-white/[0.08] flex items-center justify-center lg:justify-start">
          <SafirLogo variant="dark-bg" size="sm" collapsed={sidebarCollapsed} showPoweredBy />
        </div>

        <nav className="flex-1 px-3 py-3 space-y-5 overflow-y-auto">
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 pb-1.5 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#9BB0D1]">
                <span>{navConfig.groupTitle}</span>
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              </div>
            )}

            {navConfig.items.map((item) => {
              const Icon = item.icon;
              const active = viewKey === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setViewKey(item.key)}
                  title={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full tdm-nav-link ${active ? 'tdm-nav-link-active' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0 opacity-95" aria-hidden="true" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-3">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? copy.expandMenu : copy.collapseMenu}
            className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-[10px] bg-white/[0.06] hover:bg-white/10 text-[13px] font-medium text-[#BFD0EA] hover:text-white transition cursor-pointer"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
            {!sidebarCollapsed && <span>{copy.collapseMenu}</span>}
          </button>
        </div>
      </aside>

      {/* ==================== WORKSPACE PRINCIPAL ==================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR VERRE DÉPOLI TANDEM */}
        <header className="no-print sticky top-0 z-30 min-h-[64px] tdm-topbar-glass px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="relative w-full max-w-[340px]">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--tdm-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={copy.searchPlaceholder}
              placeholder={copy.searchPlaceholder}
              className="w-full h-[40px] pl-10 pr-16 text-[13px] bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] rounded-[10px] text-[var(--tdm-text)] placeholder-[var(--tdm-muted)] focus:outline-none focus:border-[#1260EC] focus:ring-4 focus:ring-[#1260EC]/15 transition"
            />
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--tdm-muted)] bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-[6px]">
              Ctrl K
            </kbd>
          </div>

          {/* Live Industrial System Health Pill */}
          <div className="hidden xl:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] text-xs shadow-sm whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 pulse-dot shrink-0" />
            <span className="font-extrabold text-emerald-700 dark:text-emerald-300">SAP BTP Live</span>
            <span className="text-[var(--tdm-border)]">·</span>
            <span className="text-[var(--tdm-muted)] font-mono text-[11px]">18 ms</span>
          </div>

          <div className="flex items-center gap-2.5">
            {demoAccounts.length > 0 && (
              <select
                aria-label="Basculer de profil utilisateur"
                value={user.email}
                onChange={(e) => handleQuickSwitch(e.target.value)}
                className="hidden md:block bg-[#0072CE]/10 text-[#0072CE] dark:text-[#3898FF] border border-[#0072CE]/30 rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer focus:outline-none max-w-[240px] min-h-[38px] shadow-sm"
              >
                {demoAccounts.map((acc) => (
                  <option key={acc.email} value={acc.email}>
                    {acc.role} — {acc.fullName.split('(')[0].trim()}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setViewKey('sap_monitor')}
              aria-label={copy.sapConsoleTitle}
              title={copy.sapConsoleTitle}
              className="relative w-9 h-9 rounded-xl bg-[var(--tdm-surface-muted)] hover:brightness-95 flex items-center justify-center text-[var(--tdm-muted)] border border-[var(--tdm-border)] transition cursor-pointer"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F37021]"
              />
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={copy.toggleTheme}
              title={copy.toggleTheme}
              className="w-9 h-9 rounded-xl bg-[var(--tdm-surface-muted)] hover:brightness-95 flex items-center justify-center border border-[var(--tdm-border)] transition cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#F37021]" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-[#0A1F44]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={copy.toggleLang}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black text-[var(--tdm-muted)] hover:text-[var(--tdm-text)] border border-[var(--tdm-border)] cursor-pointer min-h-[36px]"
            >
              <Globe className="w-3.5 h-3.5 text-[#0072CE]" aria-hidden="true" />
              <span>{lang}</span>
            </button>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-[var(--tdm-border)]">
              <div
                aria-hidden="true"
                className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#0072CE] to-[#3898FF] text-white font-black text-xs flex items-center justify-center shadow-md"
              >
                {initials}
              </div>
              <div className="leading-tight max-w-[170px]">
                <div className="text-xs font-black truncate">{user.fullName}</div>
                <div className="text-[10.5px] font-bold text-[#F37021] truncate">
                  {roleSubtitle}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label={copy.logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:bg-[var(--tdm-surface-muted)] text-xs font-semibold transition cursor-pointer min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{copy.logout}</span>
            </button>
          </div>
        </header>

        {/* Mobile Nav */}
        <nav
          aria-label="Navigation mobile"
          className="no-print flex lg:hidden bg-[var(--tdm-surface)] border-b border-[var(--tdm-border)] px-4 py-2 gap-1.5 overflow-x-auto"
        >
          {navConfig.items.map((item) => (
            <button
              key={item.key}
              onClick={() => setViewKey(item.key)}
              aria-current={viewKey === item.key ? 'page' : undefined}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer min-h-[36px] ${
                viewKey === item.key
                  ? 'bg-[#0A1F44] text-white'
                  : 'text-[var(--tdm-muted)] bg-[var(--tdm-surface-muted)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="no-print mx-auto mt-3 px-4 py-2 rounded-full bg-[#0A1F44] text-white text-xs font-semibold shadow-md"
          >
            {toast}
          </div>
        )}

        <main className="px-4 sm:px-8 py-6 max-w-[1360px] w-full mx-auto space-y-6 flex-1">
          {viewKey === 'sap_monitor' ? (
            <SapMonitorPanel />
          ) : user.role === 'DISTRIBUTEUR' ? (
            <DistributorPortal
              user={user}
              activeView={(viewKey === 'orders' ? 'orders' : 'catalog') as DistributorViewKey}
              searchQuery={searchQuery}
            />
          ) : user.role === 'ADMIN_USINE' ? (
            <AdminPortal
              user={user}
              activeView={
                (['analytics', 'quotas', 'habilitations', 'sap', 'stocks'].includes(viewKey)
                  ? viewKey
                  : 'analytics') as AdminViewKey
              }
              onNavigateView={(v) => setViewKey(v)}
            />
          ) : (
            <GatePortal
              user={user}
              activeView={(viewKey === 'history' ? 'history' : 'control') as GateViewKey}
            />
          )}
        </main>

        <footer className="no-print border-t border-[var(--tdm-border)] bg-[var(--tdm-surface)] px-6 py-2.5 text-[11px] text-[var(--tdm-muted)] flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1260EC]" aria-hidden="true" />
            Safir Connect Framework · OAuth 2.0 / OIDC / SAP IAS · ISO 27001
          </span>
          <span className="font-mono">Charte Tandem · SAP S/4HANA &amp; SAP Business One</span>
        </footer>
      </div>
    </div>
  );
}
