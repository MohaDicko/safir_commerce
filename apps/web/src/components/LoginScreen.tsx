'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Factory,
  Globe,
  Loader2,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Truck,
} from 'lucide-react';
import { apiFetch, setToken } from '@/lib/api';
import SafirLogo from '@/components/SafirLogo';

const loginSchema = z.object({
  email: z.string().email('Adresse email professionnelle invalide.'),
  password: z.string().min(6, 'Mot de passe requis (6 caractères minimum).'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface DemoAccount {
  email: string;
  fullName: string;
  role: string;
  siteName: string | null;
  sapErpType: string | null;
  distributorName: string | null;
}

interface LoginScreenProps {
  onLoggedIn: (user: any) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  lang: 'FR' | 'EN';
  onToggleLang: () => void;
  sessionNotice?: string;
}

type RoleType = 'ADMIN_USINE' | 'DISTRIBUTEUR' | 'AGENT_GUERITE';

const COPY = {
  FR: {
    headline: 'De la commande usine au chargement.',
    leadBefore: 'Interfaces et droits d’accès (RBAC/ABAC) cloisonnés entre',
    leadRoles: ['Direction Usine', 'Distributeurs B2B', 'Agents de Guérite'],
    subCard: 'Choisissez un espace métier pour accéder à votre portail.',
    roleLabel: 'Profil rattaché',
    emailLabel: 'Email professionnel',
    passLabel: 'Mot de passe',
    submitPrefix: 'Ouvrir l’espace',
    authenticating: 'Authentification en cours...',
    sitesLabel: '3 Sites',
    sitesDesc: 'GMB, CIMAL & Koulikoro',
    erpLabel: '2 ERP SAP',
    erpDesc: 'S/4HANA OData & SAP B1',
    gateLabel: 'Guérites PWA',
    gateDesc: 'QR HMAC & Mode Offline',
    showPass: 'Afficher ou masquer le mot de passe',
    toggleTheme: 'Basculer le thème clair ou sombre',
    toggleLang: 'Changer de langue (FR/EN)',
    roles: {
      ADMIN_USINE: {
        title: 'Direction Usine & DSI SAP',
        grants: 'Analytique, quotas DAE, habilitations et config SAP',
        btn: 'Direction Usine',
      },
      DISTRIBUTEUR: {
        title: 'Distributeur Agréé (Client B2B)',
        grants: 'Catalogue multi-sites, solvabilité SAP et bons QR',
        btn: 'Distributeur B2B',
      },
      AGENT_GUERITE: {
        title: 'Agent Guérite / Tablette de Piste',
        grants: 'Scan QR caméra, pesée pont-bascule & suivi piste',
        btn: 'Guérite PWA',
      },
    },
  },
  EN: {
    headline: 'From plant order to gate loading.',
    leadBefore: 'Role-isolated workspaces (RBAC/ABAC) across',
    leadRoles: ['Plant Management', 'B2B Distributors', 'Gate Operators'],
    subCard: 'Select an operational workspace to access your portal.',
    roleLabel: 'Assigned profile',
    emailLabel: 'Work email',
    passLabel: 'Password',
    submitPrefix: 'Open workspace',
    authenticating: 'Signing in...',
    sitesLabel: '3 Plants',
    sitesDesc: 'GMB, CIMAL & Koulikoro',
    erpLabel: '2 SAP ERPs',
    erpDesc: 'S/4HANA OData & SAP B1',
    gateLabel: 'Gate PWA',
    gateDesc: 'HMAC QR & Offline Sync',
    showPass: 'Show or hide password',
    toggleTheme: 'Toggle light or dark theme',
    toggleLang: 'Switch language (FR/EN)',
    roles: {
      ADMIN_USINE: {
        title: 'Plant Direction & SAP IT',
        grants: 'Analytics, DAE quotas, authorizations & SAP config',
        btn: 'Plant Direction',
      },
      DISTRIBUTEUR: {
        title: 'Authorized B2B Distributor',
        grants: 'Multi-site catalog, SAP credit check & QR passes',
        btn: 'Distributor B2B',
      },
      AGENT_GUERITE: {
        title: 'Gate Agent / Yard Tablet',
        grants: 'Camera QR scan, weighbridge & flowmeter control',
        btn: 'Gate PWA',
      },
    },
  },
} as const;

export function LoginScreen({
  onLoggedIn,
  darkMode,
  onToggleDark,
  lang,
  onToggleLang,
  sessionNotice,
}: LoginScreenProps) {
  const [selectedRole, setSelectedRole] = useState<RoleType>('DISTRIBUTEUR');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const t = COPY[lang];

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'distributeur@socim-mali.ml',
      password: 'Safir2026!',
    },
  });

  const currentEmail = watch('email');

  useEffect(() => {
    apiFetch<DemoAccount[]>('/auth/demo-accounts')
      .then(setDemoAccounts)
      .catch(() => {});
  }, []);

  const roleCards: {
    role: RoleType;
    title: string;
    grants: string;
    defaultEmail: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      role: 'ADMIN_USINE',
      title: t.roles.ADMIN_USINE.title,
      grants: t.roles.ADMIN_USINE.grants,
      defaultEmail: 'admin.gmb@safir-commerce.ml',
      icon: Factory,
    },
    {
      role: 'DISTRIBUTEUR',
      title: t.roles.DISTRIBUTEUR.title,
      grants: t.roles.DISTRIBUTEUR.grants,
      defaultEmail: 'distributeur@socim-mali.ml',
      icon: Building2,
    },
    {
      role: 'AGENT_GUERITE',
      title: t.roles.AGENT_GUERITE.title,
      grants: t.roles.AGENT_GUERITE.grants,
      defaultEmail: 'guerite.gmb@safir-commerce.ml',
      icon: Truck,
    },
  ];

  const matchingAccounts = demoAccounts.filter((a) => a.role === selectedRole);

  function handleSelectRole(role: RoleType, defaultEmail: string) {
    setSelectedRole(role);
    const firstMatch = demoAccounts.find((a) => a.role === role);
    setValue('email', firstMatch?.email || defaultEmail);
    setServerError('');
  }

  async function onSubmit(values: LoginFormValues) {
    setServerError('');
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setToken(res.accessToken);
      onLoggedIn(res.user);
    } catch (err: any) {
      setServerError(err.message || 'Identifiants invalides');
    }
  }

  return (
    <div className="min-h-screen w-full relative overflow-hidden flex flex-col lg:flex-row bg-[#06152E]">
      {/* Background Industrial Grid & Radial Ambient Glow */}
      <div className="absolute inset-0 industrial-grid-bg opacity-70 pointer-events-none" />
      <div
        className="absolute -top-32 -left-32 w-96 h-96 rounded-full pointer-events-none opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #0072CE 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-32 left-1/3 w-96 h-96 rounded-full pointer-events-none opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #F37021 0%, transparent 70%)' }}
      />

      {/* Exact Tandem Diagonal Right Panel */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute inset-0 pointer-events-none transition-colors duration-300"
        style={{
          background: darkMode
            ? 'linear-gradient(135deg, #091A36 0%, #050E1E 100%)'
            : 'linear-gradient(135deg, #EDF3FB 0%, #F7FAFF 100%)',
          clipPath: 'polygon(54% 0, 100% 0, 100% 100%, 40% 100%)',
        }}
      />

      {/* Top-Right Tandem Pills */}
      <div className="relative lg:absolute lg:top-6 lg:right-6 z-30 flex items-center justify-end gap-3 px-6 pt-5 lg:p-0">
        <button
          type="button"
          onClick={onToggleLang}
          aria-label={t.toggleLang}
          className="tdm-pill-btn px-4 py-2 text-xs font-bold flex items-center gap-2 min-h-[40px]"
        >
          <Globe className="w-4 h-4 text-[#0072CE]" aria-hidden="true" />
          <span>{lang}</span>
          <span className="text-[10px] opacity-60" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={t.toggleTheme}
          title={t.toggleTheme}
          className="tdm-pill-btn w-10 h-10 flex items-center justify-center"
        >
          {darkMode ? (
            <Sun className="w-4 h-4 text-[#F37021]" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-[#0A1F44]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* LEFT BRANDING */}
      <div className="relative z-10 lg:w-[48%] px-6 sm:px-14 py-8 lg:py-16 flex flex-col justify-between text-white">
        <div>
          {/* Executive Certification Chip */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 text-[11px] font-semibold text-sky-200 mb-5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8] pulse-dot" />
            <span>Architecture DSI · SAP S/4HANA &amp; SAP Business One</span>
          </div>

          <SafirLogo variant="dark-bg" size="lg" showTagline />

          <div className="w-16 h-1.5 rounded-full bg-gradient-to-r from-[#F37021] to-[#FFA43A] mt-7 mb-6 shadow-sm" />

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.10] max-w-lg text-pretty">
            De la commande usine <span className="text-[#38BDF8]">au pont-bascule.</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-md leading-relaxed text-pretty font-normal">
            {t.leadBefore}{' '}
            <strong className="text-white font-bold">{t.leadRoles[0]}</strong>,{' '}
            <strong className="text-white font-bold">{t.leadRoles[1]}</strong> &amp;{' '}
            <strong className="text-white font-bold">{t.leadRoles[2]}</strong>.
          </p>

          {/* Live Industrial Telemetry Preview Box */}
          <div className="mt-8 p-4 rounded-2xl bg-white/[0.06] backdrop-blur-lg border border-white/10 max-w-md shadow-lg">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 pb-2 border-b border-white/10">
              <span className="flex items-center gap-1.5 font-bold text-sky-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                POSTE GUÉRITE GMB · EN TEMPS RÉEL
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                HMAC-SHA256 ACTIF
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Tare Camion</div>
                <div className="font-mono font-bold text-sky-200 mt-0.5 text-sm">14.50 T</div>
              </div>
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Brut Pesé</div>
                <div className="font-mono font-bold text-amber-200 mt-0.5 text-sm">44.20 T</div>
              </div>
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Écart Tolérance</div>
                <div className="font-mono font-bold text-emerald-400 mt-0.5 text-sm">-1.0 % (OK)</div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Industrial KPIs */}
        <div className="hidden sm:grid grid-cols-3 gap-4 pt-8 border-t border-white/15 max-w-lg text-xs">
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-[#F37021] font-black text-xl tabular-nums tracking-tight">{t.sitesLabel}</div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.sitesDesc}</div>
          </div>
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-[#38BDF8] font-black text-xl tabular-nums tracking-tight">{t.erpLabel}</div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.erpDesc}</div>
          </div>
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-emerald-400 font-black text-xl tabular-nums tracking-tight">{t.gateLabel}</div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.gateDesc}</div>
          </div>
        </div>
      </div>

      {/* RIGHT LOGIN CARD */}
      <div className="relative z-10 lg:w-[52%] px-5 sm:px-12 pb-12 lg:py-12 flex items-center justify-center">
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="tdm-card tdm-orange-corner w-full max-w-[510px] p-6 sm:p-9 space-y-5 shadow-2xl"
        >
          <div className="text-center">
            <div className="inline-flex justify-center">
              <SafirLogo variant={darkMode ? 'dark-bg' : 'light-bg'} size="lg" showTagline />
            </div>
            <p className="text-xs mt-2.5 text-[var(--tdm-muted)] font-medium text-pretty">{t.subCard}</p>
          </div>

          {sessionNotice && (
            <div
              role="status"
              aria-live="polite"
              className="text-xs bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-300/60 dark:border-amber-500/30 px-3.5 py-2.5 rounded-xl font-medium"
            >
              {sessionNotice}
            </div>
          )}

          {/* 3 Tactile Role Cards */}
          <div className="space-y-2.5" role="radiogroup" aria-label={t.roleLabel}>
            {roleCards.map((rc) => {
              const Icon = rc.icon;
              const active = selectedRole === rc.role;
              return (
                <button
                  key={rc.role}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectRole(rc.role, rc.defaultEmail)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all duration-150 flex items-start gap-3.5 cursor-pointer relative ${
                    active
                      ? 'border-[#0072CE] bg-[#0072CE]/[0.08] dark:bg-[#3898FF]/[0.12] shadow-sm ring-1 ring-[#0072CE]/40'
                      : 'border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:border-slate-400 dark:hover:border-slate-600 hover:bg-[var(--tdm-surface-muted)]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      active
                        ? 'bg-[#0072CE] text-white shadow-md'
                        : 'bg-[var(--tdm-surface-muted)] text-[var(--tdm-muted)] border border-[var(--tdm-border)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-black tracking-tight ${
                          active ? 'text-[#0072CE] dark:text-[#3898FF]' : 'text-[var(--tdm-text)]'
                        }`}
                      >
                        {rc.title}
                      </span>
                      {active ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F37021] bg-[#F37021]/10 px-2 py-0.5 rounded-full border border-[#F37021]/30">
                          SÉLECTIONNÉ
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-[var(--tdm-muted)] opacity-60">
                          {rc.role === 'ADMIN_USINE' ? 'DSI · Usine' : rc.role === 'DISTRIBUTEUR' ? 'Client B2B' : 'Guérite PWA'}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-1 leading-snug text-pretty ${
                        active ? 'text-[var(--tdm-text)] font-medium' : 'text-[var(--tdm-muted)]'
                      }`}
                    >
                      {rc.grants}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sélecteur de compte exact dans le rôle sélectionné */}
          {matchingAccounts.length > 0 && (
            <div>
              <label
                htmlFor="demo-profile-select"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.roleLabel} ({matchingAccounts.length})
              </label>
              <select
                id="demo-profile-select"
                value={currentEmail}
                onChange={(e) => setValue('email', e.target.value)}
                className="horizon-input text-xs font-semibold"
              >
                {matchingAccounts.map((acc) => (
                  <option key={acc.email} value={acc.email}>
                    {acc.fullName} {acc.sapErpType ? `[${acc.sapErpType}]` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label
                htmlFor="login-email"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                {...register('email')}
                className="horizon-input text-xs"
                autoComplete="username"
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && (
                <p className="text-[11px] text-red-600 mt-1">{errors.email.message}</p>
              )}
            </div>
            <div className="sm:col-span-5">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.passLabel}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  className="horizon-input pr-9 text-xs"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--tdm-muted)] hover:text-[var(--tdm-text)] cursor-pointer p-1"
                  aria-label={t.showPass}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-[11px] text-red-600 mt-1">{errors.password.message}</p>
              )}
            </div>
          </div>

          {serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="text-xs bg-red-50 text-red-800 border border-red-200 px-3 py-2 rounded-xl flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0D5BD7] hover:bg-[#0A4AB2] flex items-center justify-center gap-2 shadow-md shadow-[#0D5BD7]/20 transition cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{t.authenticating}</span>
              </>
            ) : (
              <>
                <span>
                  {t.submitPrefix} {t.roles[selectedRole].btn}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
