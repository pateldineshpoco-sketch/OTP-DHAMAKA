import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BookOpen,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { AppEditorModal } from './components/AppEditorModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ManageKeysModal } from './components/ManageKeysModal';
import { Toast } from './components/Toast';
import { ApiError, apiRequest, setAdminToken } from './lib/api';
import { TEMPLATE_PRESETS, cn } from './lib/utils';
import { AppsView } from './views/AppsView';
import { DocsView } from './views/DocsView';
import { OverviewView } from './views/OverviewView';
import { SenderAuthView } from './views/SenderAuthView';
import { TestConsoleView } from './views/TestConsoleView';
import type {
  ActivityLog,
  AppPayload,
  AuthStatusResponse,
  GatewaySettings,
  OtpApp,
  OverviewResponse,
  SenderInfo,
  SenderPoolSnapshot,
  SummaryStats,
  ViewId,
  WhatsAppStatus,
} from './types';

const NAV_ITEMS: Array<{
  id: ViewId;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: typeof LayoutGrid;
}> = [
  {
    id: 'overview',
    label: 'Home',
    shortLabel: 'Home',
    subtitle: 'Status, counts & recent OTP activity',
    icon: LayoutGrid,
  },
  {
    id: 'auth',
    label: 'Numbers',
    shortLabel: 'Numbers',
    subtitle: 'Connect 1 or more WhatsApp sender numbers',
    icon: Smartphone,
  },
  {
    id: 'apps',
    label: 'Apps',
    shortLabel: 'Apps',
    subtitle: 'Create endpoints and multiple API keys',
    icon: KeyRound,
  },
  {
    id: 'test',
    label: 'Test',
    shortLabel: 'Test',
    subtitle: 'Send and verify OTPs right here',
    icon: Send,
  },
  {
    id: 'docs',
    label: 'Docs',
    shortLabel: 'Docs',
    subtitle: 'Ready-to-copy code for your apps',
    icon: BookOpen,
  },
];

const DEFAULT_SETTINGS: GatewaySettings = {
  ipAllowlistEnabled: false,
  ipAllowlist: [],
  spintaxEnabled: true,
  recipientCooldownSeconds: 60,
  minDelayMs: 2500,
  maxDelayMs: 7500,
  maxPerHour: 30,
  dailyCap: 150,
};

const EMPTY_POOL: SenderPoolSnapshot = {
  provider: 'baileys',
  ready: false,
  activeCount: 0,
  cooldownCount: 0,
  bannedCount: 0,
  totalCount: 0,
  rotationMode: 'lru-round-robin',
  senders: [],
};

interface KeyModalState {
  open: boolean;
  title: string;
  appName: string;
  slug: string;
  apiKey: string | null;
}

interface ConfirmState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warn';
  action: (() => Promise<void>) | null;
}

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [view, setView] = useState<ViewId>('overview');
  const [loading, setLoading] = useState(true);
  const [baseUrl, setBaseUrl] = useState(window.location.origin);
  const [defaultTemplate, setDefaultTemplate] = useState(TEMPLATE_PRESETS.clean);
  const [whatsapp, setWhatsapp] = useState<WhatsAppStatus>({
    provider: 'baileys',
    status: 'disconnected',
    ready: false,
    activeCount: 0,
    totalCount: 0,
    cooldownCount: 0,
    bannedCount: 0,
    rotationMode: 'lru-round-robin',
  });
  const [pool, setPool] = useState<SenderPoolSnapshot>(EMPTY_POOL);
  const [settings, setSettings] = useState<GatewaySettings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<SummaryStats>({
    appsCount: 0,
    sendersTotal: 0,
    sendersActive: 0,
    sent: 0,
    verified: 0,
    failed: 0,
    authDenied: 0,
  });
  const [apps, setApps] = useState<OtpApp[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [testAppId, setTestAppId] = useState('');

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<OtpApp | null>(null);
  const [keysModalAppId, setKeysModalAppId] = useState<string | null>(null);
  const [keyModal, setKeyModal] = useState<KeyModalState>({
    open: false,
    title: '',
    appName: '',
    slug: '',
    apiKey: null,
  });
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    tone: 'danger',
    action: null,
  });
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await apiRequest<OverviewResponse>('/api/admin/overview');
        setBaseUrl(data.baseUrl || window.location.origin);
        setDefaultTemplate(data.defaultTemplate || TEMPLATE_PRESETS.clean);
        setWhatsapp(data.whatsapp);
        setPool(data.pool || EMPTY_POOL);
        setSettings(data.settings || DEFAULT_SETTINGS);
        setStats(data.stats);
        setApps(data.apps || []);
        setLogs(data.logs || []);
        setAuthRequired(Boolean(data.passwordProtected));
        setAuthenticated(true);
      } catch (err) {
        if (err instanceof ApiError && err.authRequired) {
          setAuthRequired(true);
          setAuthenticated(false);
        } else if (!silent) {
          showToast(err instanceof Error ? err.message : 'Failed to load dashboard');
        }
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  // Initial check: opens directly unless user explicitly set ADMIN_PASSWORD in .env
  useEffect(() => {
    (async () => {
      try {
        const status = await apiRequest<AuthStatusResponse>('/api/admin/auth/status');
        setAuthRequired(status.required);
        setAuthenticated(status.authenticated);
        if (status.authenticated) {
          await loadOverview();
        }
      } catch {
        setAuthenticated(true);
        await loadOverview();
      } finally {
        setAuthChecking(false);
      }
    })();
  }, [loadOverview]);

  // Poll senders only while one is waiting for pairing code or connecting
  useEffect(() => {
    if (!authenticated) return;
    const shouldPoll = pool.senders.some(
      (s) => s.status === 'awaiting_code' || s.status === 'connecting'
    );
    if (!shouldPoll) return;

    const timer = window.setInterval(async () => {
      try {
        const res = await apiRequest<{
          ok: boolean;
          pool: SenderPoolSnapshot;
          whatsapp: WhatsAppStatus;
        }>('/api/admin/senders');
        const prevActive = pool.activeCount;
        setPool(res.pool);
        setWhatsapp(res.whatsapp);
        if (res.pool.activeCount > prevActive) {
          showToast('WhatsApp connected');
          loadOverview(true);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2500);

    return () => window.clearInterval(timer);
  }, [authenticated, pool.senders, pool.activeCount, loadOverview, showToast]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      const res = await apiRequest<{ ok: boolean; token?: string }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ password: passwordInput }),
      });
      if (res.token) setAdminToken(res.token);
      setPasswordInput('');
      setAuthenticated(true);
      await loadOverview();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAdminToken('');
    setAuthenticated(false);
    showToast('Signed out');
  };

  const navigate = useCallback((next: ViewId) => {
    setView(next);
    scrollRef.current?.scrollTo({ top: 0 });
  }, []);

  const handleOpenCreate = () => {
    setEditingApp(null);
    setEditorOpen(true);
  };

  const handleSaveApp = async (payload: AppPayload, editingId: string | null) => {
    if (editingId) {
      await apiRequest(`/api/admin/apps/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setEditorOpen(false);
      showToast('App updated');
      await loadOverview(true);
    } else {
      const res = await apiRequest<{ ok: boolean; app: OtpApp; apiKey: string }>(
        '/api/admin/apps',
        { method: 'POST', body: JSON.stringify(payload) }
      );
      setEditorOpen(false);
      await loadOverview(true);
      setKeyModal({
        open: true,
        title: 'App & API Key Ready',
        appName: res.app.name,
        slug: res.app.slug,
        apiKey: res.apiKey,
      });
    }
  };

  const handleCreateAppKey = async (appId: string, name: string) => {
    const res = await apiRequest<{
      ok: boolean;
      app: OtpApp;
      apiKey: string;
      key: { name: string };
    }>(`/api/admin/apps/${appId}/keys`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    setApps((prev) => prev.map((a) => (a.id === res.app.id ? res.app : a)));
    showToast(`Created key "${res.key.name}"`);
    return { apiKey: res.apiKey, keyName: res.key.name };
  };

  const handleRevokeAppKey = async (appId: string, keyId: string, keyName: string) => {
    const res = await apiRequest<{ ok: boolean; app: OtpApp }>(
      `/api/admin/apps/${appId}/keys/${keyId}`,
      { method: 'DELETE' }
    );
    setApps((prev) => prev.map((a) => (a.id === res.app.id ? res.app : a)));
    showToast(`Revoked "${keyName}"`);
  };

  const handleAddSender = async (label: string, phone: string) => {
    const res = await apiRequest<{
      ok: boolean;
      pool: SenderPoolSnapshot;
      whatsapp: WhatsAppStatus;
    }>('/api/admin/senders', {
      method: 'POST',
      body: JSON.stringify({ label, phone }),
    });
    setPool(res.pool);
    setWhatsapp(res.whatsapp);
    showToast('Pairing code ready');
  };

  const handleRepairSender = async (senderId: string, phone: string) => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        pool: SenderPoolSnapshot;
        whatsapp: WhatsAppStatus;
      }>(`/api/admin/senders/${senderId}/pair`, {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      setPool(res.pool);
      setWhatsapp(res.whatsapp);
      showToast('New code ready');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to get code');
    }
  };

  const handleTogglePause = async (sender: SenderInfo) => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        pool: SenderPoolSnapshot;
        whatsapp: WhatsAppStatus;
      }>(`/api/admin/senders/${sender.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ paused: !sender.paused }),
      });
      setPool(res.pool);
      setWhatsapp(res.whatsapp);
      showToast(sender.paused ? `${sender.label} resumed` : `${sender.label} paused`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleRequestDeleteSender = (sender: SenderInfo) => {
    setConfirmState({
      open: true,
      title: `Remove ${sender.label}?`,
      description: 'Disconnects this WhatsApp session and clears its saved auth files.',
      confirmLabel: 'Remove',
      tone: 'danger',
      action: async () => {
        const res = await apiRequest<{
          ok: boolean;
          pool: SenderPoolSnapshot;
          whatsapp: WhatsAppStatus;
        }>(`/api/admin/senders/${sender.id}`, { method: 'DELETE' });
        setPool(res.pool);
        setWhatsapp(res.whatsapp);
        showToast('Number removed');
      },
    });
  };

  const handleSaveSettings = async (patch: Partial<GatewaySettings>) => {
    try {
      const res = await apiRequest<{ ok: boolean; settings: GatewaySettings }>(
        '/api/admin/settings',
        { method: 'PATCH', body: JSON.stringify(patch) }
      );
      setSettings(res.settings);
      showToast('Settings saved');
      loadOverview(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const handleDeleteApp = (app: OtpApp) => {
    setConfirmState({
      open: true,
      title: `Delete ${app.name}?`,
      description: `Removes /api/v1/apps/${app.slug} and revokes all of its API keys.`,
      confirmLabel: 'Delete App',
      tone: 'danger',
      action: async () => {
        await apiRequest(`/api/admin/apps/${app.id}`, { method: 'DELETE' });
        showToast('App deleted');
        await loadOverview(true);
      },
    });
  };

  const runConfirmedAction = async () => {
    if (!confirmState.action) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState((prev) => ({ ...prev, open: false, action: null }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setConfirmBusy(false);
    }
  };

  if (authChecking) {
    return (
      <div className="grid h-dvh w-full place-items-center bg-[#f8fafc]">
        <div className="text-[13.5px] font-medium text-zinc-500">Loading…</div>
      </div>
    );
  }

  // Shown ONLY when user explicitly sets ADMIN_PASSWORD in .env
  if (!authenticated && authRequired) {
    return (
      <div className="grid h-dvh w-full place-items-center bg-[#f8fafc] p-4">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white">
              <Lock className="size-5" />
            </div>
            <div>
              <h1 className="m-0 text-[18px] font-bold text-zinc-900">OpenWA-OTP</h1>
              <p className="m-0 text-[12.5px] text-zinc-500">Enter your password to continue</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="mt-5 flex flex-col gap-3">
            <input
              type="password"
              autoComplete="current-password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Admin password"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-55"
            >
              {loginBusy ? 'Signing in…' : 'Open Dashboard'}
            </button>
            {loginError && (
              <p className="m-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-700">
                {loginError}
              </p>
            )}
          </form>
        </div>
        <Toast message={toast} />
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === view) || NAV_ITEMS[0];
  const waReady = whatsapp.ready;
  const waLabel =
    whatsapp.provider === 'meta'
      ? 'Meta API'
      : waReady
        ? `${whatsapp.activeCount} online`
        : 'Offline';
  const keysModalApp = keysModalAppId ? apps.find((a) => a.id === keysModalAppId) || null : null;

  return (
    <div className="grid h-dvh w-full overflow-hidden bg-[#f8fafc] md:grid-cols-[236px_minmax(0,1fr)]">
      {/* Desktop Sidebar */}
      <aside className="hidden h-dvh flex-col border-r border-zinc-200/80 bg-white px-3 py-5 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white">
            <ShieldCheck className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[14.5px] font-bold leading-tight text-zinc-900">OpenWA-OTP</div>
            <div className="text-[11px] text-zinc-500">WhatsApp OTP Console</div>
          </div>
        </div>

        <nav className="mt-6 flex flex-col gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors duration-100',
                  active
                    ? 'bg-emerald-50 font-semibold text-emerald-800'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2">
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="flex w-full items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-left transition-colors hover:bg-zinc-100"
          >
            <span
              className={cn(
                'size-2 shrink-0 rounded-full',
                waReady ? 'bg-emerald-500' : 'bg-amber-500'
              )}
            />
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold text-zinc-900">{waLabel}</div>
              <div className="truncate text-[11px] text-zinc-500">
                {waReady ? 'Ready to send OTPs' : 'Tap to connect'}
              </div>
            </div>
          </button>

          {authRequired && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[12.5px] font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            >
              <LogOut className="size-3.5" />
              Sign Out
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex h-dvh min-w-0 flex-col overflow-hidden">
        <main
          ref={scrollRef}
          className="scroll-pane flex-1 min-h-0 w-full min-w-0 pt-[env(safe-area-inset-top)] md:pt-0"
        >
          <div className="mx-auto w-full min-w-0 max-w-5xl px-4 pt-5 pb-6 md:px-8 md:pt-7 md:pb-10">
            {/* Clean Frameless Inline Title Row */}
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="m-0 text-[23px] font-bold leading-tight text-zinc-900 md:text-[26px]">
                    {activeNav.label}
                  </h1>
                  <button
                    type="button"
                    onClick={() => navigate('auth')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700 md:hidden"
                  >
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        waReady ? 'bg-emerald-500' : 'bg-amber-500'
                      )}
                    />
                    {waLabel}
                  </button>
                </div>
                <p className="mt-0.5 text-[13.5px] text-zinc-500">{activeNav.subtitle}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2 pt-0.5">
                <button
                  type="button"
                  aria-label="Refresh"
                  onClick={async () => {
                    await loadOverview(true);
                    showToast('Refreshed');
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 active:scale-95"
                >
                  <RefreshCw className="size-4" />
                </button>

                {authRequired && (
                  <button
                    type="button"
                    aria-label="Sign out"
                    onClick={handleLogout}
                    className="grid size-9 shrink-0 place-items-center rounded-full border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 active:scale-95 md:hidden"
                  >
                    <LogOut className="size-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="hidden items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.98] md:inline-flex"
                >
                  <Plus className="size-4" />
                  New App
                </button>
              </div>
            </div>

            {view === 'overview' && (
              <OverviewView
                whatsapp={whatsapp}
                stats={stats}
                logs={logs}
                loading={loading}
                onNavigate={navigate}
                onCreateApp={handleOpenCreate}
                onRefreshLogs={async () => {
                  await loadOverview(true);
                  showToast('Refreshed');
                }}
              />
            )}

            {view === 'auth' && (
              <SenderAuthView
                pool={pool}
                settings={settings}
                onAddSender={handleAddSender}
                onRepairSender={handleRepairSender}
                onTogglePause={handleTogglePause}
                onRequestDeleteSender={handleRequestDeleteSender}
                onSaveSettings={handleSaveSettings}
                onCopied={showToast}
              />
            )}

            {view === 'apps' && (
              <AppsView
                apps={apps}
                baseUrl={baseUrl}
                loading={loading}
                onCreate={handleOpenCreate}
                onEdit={(app) => {
                  setEditingApp(app);
                  setEditorOpen(true);
                }}
                onTest={(app) => {
                  setTestAppId(app.id);
                  navigate('test');
                }}
                onManageKeys={(app) => setKeysModalAppId(app.id)}
                onDelete={handleDeleteApp}
                onCopied={showToast}
              />
            )}

            {view === 'test' && (
              <TestConsoleView
                apps={apps}
                selectedAppId={testAppId}
                onSelectApp={setTestAppId}
                onCreateApp={handleOpenCreate}
                onActivityChanged={() => loadOverview(true)}
              />
            )}

            {view === 'docs' && (
              <DocsView apps={apps} baseUrl={baseUrl} onCopied={showToast} />
            )}
          </div>
        </main>

        {/* Simple Zero-Lag Mobile Bottom Bar */}
        <nav
          aria-label="Mobile navigation"
          className="z-20 grid shrink-0 grid-cols-5 border-t border-zinc-200/80 bg-white px-1.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors duration-100',
                  active ? 'bg-emerald-50 font-semibold text-emerald-700' : 'text-zinc-500'
                )}
              >
                <Icon className="size-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Centered, Instant Dialogs (no lagging bottom-sheet popup) */}
      <AppEditorModal
        open={editorOpen}
        editingApp={editingApp}
        defaultTemplate={defaultTemplate}
        onClose={() => setEditorOpen(false)}
        onSubmit={handleSaveApp}
      />

      <ManageKeysModal
        open={Boolean(keysModalApp)}
        app={keysModalApp}
        baseUrl={baseUrl}
        onClose={() => setKeysModalAppId(null)}
        onCreateKey={handleCreateAppKey}
        onRevokeKey={handleRevokeAppKey}
        onCopied={showToast}
      />

      <ApiKeyModal
        open={keyModal.open}
        title={keyModal.title}
        appName={keyModal.appName}
        slug={keyModal.slug}
        apiKey={keyModal.apiKey}
        baseUrl={baseUrl}
        onClose={() => setKeyModal((prev) => ({ ...prev, open: false }))}
        onCopied={showToast}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        tone={confirmState.tone}
        busy={confirmBusy}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false, action: null }))}
        onConfirm={runConfirmedAction}
      />

      <Toast message={toast} />
    </div>
  );
}
