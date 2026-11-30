import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { UserProfile, UserData } from './types';
import { Login } from './components/Login';
import { FinanFlyLogo } from './components/FinanFlyLogo';
import { getUserInitials } from './utils/userUtils';
import { renameExpenseCategoryInUserData, removeExpenseCategoryFromUserData } from './utils/categoryUtils';
import { isUserSubscriptionActive } from './utils/subscriptionUtils';
import { FloatingMenuButton } from './components/FloatingMenuButton';
import { PullToRefresh } from './components/PullToRefresh';
import { clearAuthToken, getAuthHeaders } from './utils/authToken';
import { detectGranularMutation } from './utils/dataDiff';

// Lazy loading heavy pages and components to drastically reduce initial bundle size
const Home = lazy(() => import('./components/Home').then(m => ({ default: m.Home })));
const Dashboard = lazy(() => import('./components/Dashboard').then(m => ({ default: m.Dashboard })));
const SubscriptionPage = lazy(() => import('./components/SubscriptionPage').then(m => ({ default: m.SubscriptionPage })));
const AdminPage = lazy(() => import('./components/AdminPage').then(m => ({ default: m.AdminPage })));
const SuportePage = lazy(() => import('./components/SuportePage').then(m => ({ default: m.SuportePage })));
const ViagemPage = lazy(() => import('./components/ViagemPage').then(m => ({ default: m.ViagemPage })));
const InvestimentosPage = lazy(() => import('./components/InvestimentosPage').then(m => ({ default: m.InvestimentosPage })));
const InvestimentosConfigPage = lazy(() => import('./components/InvestimentosConfigPage').then(m => ({ default: m.InvestimentosConfigPage })));
const ModoAppWebPage = lazy(() => import('./components/ModoAppWebPage').then(m => ({ default: m.ModoAppWebPage })));
const OfflineModal = lazy(() => import('./components/OfflineModal').then(m => ({ default: m.OfflineModal })));

// Lazy loading individual views from Pages.tsx
const ReceitasPage = lazy(() => import('./components/Pages').then(m => ({ default: m.ReceitasPage })));
const DespesasPage = lazy(() => import('./components/Pages').then(m => ({ default: m.DespesasPage })));
const ResumoMensalPage = lazy(() => import('./components/Pages').then(m => ({ default: m.ResumoMensalPage })));
const ResumoAnualPage = lazy(() => import('./components/Pages').then(m => ({ default: m.ResumoAnualPage })));
const MetasPage = lazy(() => import('./components/Pages').then(m => ({ default: m.MetasPage })));
const DesejosPage = lazy(() => import('./components/Pages').then(m => ({ default: m.DesejosPage })));
const AcaoDeficitPage = lazy(() => import('./components/Pages').then(m => ({ default: m.AcaoDeficitPage })));
const ListaDeComprasPage = lazy(() => import('./components/Pages').then(m => ({ default: m.ListaDeComprasPage })));
const PlanejamentoAnualPage = lazy(() => import('./components/Pages').then(m => ({ default: m.PlanejamentoAnualPage })));
const ListManagerPage = lazy(() => import('./components/Pages').then(m => ({ default: m.ListManagerPage })));
const DadosPessoaisPage = lazy(() => import('./components/Pages').then(m => ({ default: m.DadosPessoaisPage })));

// Loading spinner fallback for lazy components
const PageLoadingFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center min-h-[350px] w-full py-12 animate-fade-in">
    <div className="relative flex items-center justify-center">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-500/20 border-t-blue-600 dark:border-blue-400/20 dark:border-t-blue-400" />
      <div className="absolute h-3.5 w-3.5 rounded-full bg-blue-500/20 animate-pulse" />
    </div>
    <span className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
      Carregando recurso...
    </span>
  </div>
);

import {
  Home as HomeIcon,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  Layers,
  Target,
  ShoppingCart,
  Settings,
  User,
  Sparkles,
  Shield,
  LogOut,
  Menu,
  X,
  Wallet,
  CreditCard,
  CheckCircle,
  CheckCircle2,
  FileText,
  Sun,
  Moon,
  AlertTriangle,
  HelpCircle,
  Plane,
  Heart,
  Database,
  PiggyBank,
  Vault,
  Globe
} from 'lucide-react';

function clearLegacyLocalData() {
  const scrubStorage = (storage: Storage | undefined) => {
    if (!storage) return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && (key.startsWith('finanfly') || key.startsWith('finanfy'))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => storage.removeItem(k));
  };

  try {
    scrubStorage(typeof localStorage !== 'undefined' ? localStorage : undefined);
    scrubStorage(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined);
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [currentPage, setCurrentPage] = useState<string>('Início');
  const [subscriptionWarning, setSubscriptionWarning] = useState<string>('');
  const [inactivityNotice, setInactivityNotice] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');
  const [saveFailurePopup, setSaveFailurePopup] = useState<{ title: string; message: string } | null>(null);

  // Sidebar toggle for responsive mobile views
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Settings menu submenus expanded status
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  // Dados menu submenus expanded status
  const [dadosExpanded, setDadosExpanded] = useState(false);

  // Floating menu (menu suspenso flutuante) apenas em memória de sessão
  const [floatingMenuEnabled, setFloatingMenuEnabled] = useState<boolean>(true);

  useEffect(() => {
    const handleFloatingMenuChanged = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      if (typeof customEvent.detail === 'boolean') {
        setFloatingMenuEnabled(customEvent.detail);
      }
    };
    window.addEventListener('finanfly_floating_menu_changed', handleFloatingMenuChanged);
    return () => window.removeEventListener('finanfly_floating_menu_changed', handleFloatingMenuChanged);
  }, []);

  const handleToggleFloatingMenu = (enabled: boolean) => {
    setFloatingMenuEnabled(enabled);
  };

  // Refs and auto-scroll for sidebar menu sections
  const navRef = useRef<HTMLElement>(null);
  const settingsSectionRef = useRef<HTMLDivElement>(null);
  const dadosSectionRef = useRef<HTMLDivElement>(null);
  const skipNextFetchUserDataRef = useRef<boolean>(false);
  const userDataRef = useRef<UserData | null>(null);
  const dataVersionRef = useRef<string | null>(null);
  const dataMutationVersionRef = useRef<number>(0);
  const fullHistoryLoadedRef = useRef<boolean>(false);
  const activeScopedYearRef = useRef<number | null>(null);
  const historyHydrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSessionEmailRef = useRef<string | null>(null);

  const cancelPendingHistoryHydration = () => {
    if (historyHydrationTimerRef.current) {
      clearTimeout(historyHydrationTimerRef.current);
      historyHydrationTimerRef.current = null;
    }
  };

  const updateUserDataState = (nextData: UserData | null) => {
    if (nextData && typeof nextData._version === 'string' && nextData._version.trim() !== '') {
      dataVersionRef.current = nextData._version;
    } else if (nextData === null) {
      dataVersionRef.current = null;
    }
    userDataRef.current = nextData;
    setUserData(nextData);
  };

  const scrollToSection = (elementRef: React.RefObject<HTMLDivElement>) => {
    setTimeout(() => {
      if (elementRef.current && navRef.current) {
        const nav = navRef.current;
        const elem = elementRef.current;
        const elemBottom = elem.offsetTop + elem.offsetHeight;
        const navVisibleBottom = nav.scrollTop + nav.clientHeight;
        
        if (elemBottom > navVisibleBottom || elem.offsetTop < nav.scrollTop) {
          nav.scrollTo({
            top: Math.max(0, elemBottom - nav.clientHeight + 24),
            behavior: 'smooth'
          });
        }
      }
    }, 100);
  };

  useEffect(() => {
    if (settingsExpanded) {
      scrollToSection(settingsSectionRef);
    }
  }, [settingsExpanded]);

  useEffect(() => {
    if (dadosExpanded) {
      scrollToSection(dadosSectionRef);
    }
  }, [dadosExpanded]);

  // Auto collapse submenus whenever navigating away from their pages
  useEffect(() => {
    const isConfigPage = [
      'Tipo de recebimento',
      'Tipos de recebimento',
      'Tipo de pagamento',
      'Tipos de pagamento',
      'Situação de recebimento',
      'Situações de recebimento',
      'Situação de pagamento',
      'Situações de pagamento',
      'Categoria Receitas',
      'Cadastro Categoria Receitas',
      'Cadastro categoria Receitas',
      'Cadastro tipos de Receitas',
      'Categoria Despesas',
      'Cadastro Categoria Despesas',
      'Cadastro categoria Despesas',
      'Tipos e Status Investimentos',
      'Modo app Web',
      'Modo App Web',
      'Modo app web'
    ].includes(currentPage);
    if (!isConfigPage) {
      setSettingsExpanded(false);
    }
    const isDadosPage = ['Dados pessoais', 'Assinatura', 'Suporte'].includes(currentPage);
    if (!isDadosPage) {
      setDadosExpanded(false);
    }
  }, [currentPage]);

  // Auto-detect language and enforce Português (Brasil) - pt-BR
  useEffect(() => {
    document.documentElement.lang = 'pt-BR';
  }, []);

  // Auto-detect mobile devices and screen resizes
  useEffect(() => {
    const handleMobileDetection = () => {
      const isMobileView = window.innerWidth < 768 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      if (isMobileView) {
        // Automatically ensure menu starts closed or closes on screen switch to mobile
        setSidebarOpen(false);
      }
    };

    handleMobileDetection();
    window.addEventListener('resize', handleMobileDetection);
    window.addEventListener('orientationchange', handleMobileDetection);
    return () => {
      window.removeEventListener('resize', handleMobileDetection);
      window.removeEventListener('orientationchange', handleMobileDetection);
    };
  }, []);

  // Close floating menu when pressing ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  // Theme layout: clear vs dark state (in-memory only, no local storage persistence)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Scrub any legacy local user/financial storage on startup
  useEffect(() => {
    clearLegacyLocalData();
  }, []);

  // Sync user data exclusively from Supabase when currentUser changes
  useEffect(() => {
    if (currentUser) {
      activeSessionEmailRef.current = currentUser.email.toLowerCase().trim();
      if (skipNextFetchUserDataRef.current) {
        skipNextFetchUserDataRef.current = false;
        return;
      }
      fetchUserData(currentUser.email);
    } else {
      activeSessionEmailRef.current = null;
      cancelPendingHistoryHydration();
      fullHistoryLoadedRef.current = false;
      activeScopedYearRef.current = null;
      updateUserDataState(null);
    }
    return () => {
      cancelPendingHistoryHydration();
    };
  }, [currentUser]);

  // Hydrate full 3-year history immediately if user visits multi-year pages before background sync finishes
  useEffect(() => {
    if (!currentUser || fullHistoryLoadedRef.current) return;
    const multiYearPages = new Set([
      'Painel',
      'Dashboard',
      'Resumo Anual',
      'Resumo anual',
      'Planejamento Anual',
      'Planejamento anual',
      'Investimentos',
      'Ações de Déficit',
      'Ações corretivas',
      'Dados pessoais',
      'Lixeira',
      'Backup e Restauração',
    ]);
    if (multiYearPages.has(currentPage)) {
      cancelPendingHistoryHydration();
      fetchUserData(currentUser.email, { full: true, silent: true });
    }
  }, [currentPage, currentUser]);

  const refreshProfile = async (email: string) => {
    try {
      const res = await fetch('/api/user/profile', {
        headers: getAuthHeaders({
          'x-user-email': email
        })
      });
      
      let data: any = null;
      try {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          data = await res.json();
        } else {
          const rawText = await res.text();
          data = JSON.parse(rawText);
        }
      } catch {
        data = null;
      }

      if (res.status === 401 || res.status === 403 || data?.isBlocked) {
        handleLogout();
        return;
      }

      if (res.ok && data?.user) {
        setCurrentUser(data.user);
      }
    } catch (err) {
      console.error('Error refreshing profile:', err);
    }
  };

  const fetchUserData = async (
    email: string,
    options?: { year?: number; full?: boolean; silent?: boolean }
  ) => {
    const normalizedEmail = email.toLowerCase().trim();
    const requestVersion = dataMutationVersionRef.current;
    const shouldLoadFull = Boolean(options?.full);
    const targetYear = !shouldLoadFull
      ? (options?.year ?? new Date().getFullYear())
      : undefined;
    const endpoint = targetYear ? `/api/user/data?year=${targetYear}` : '/api/user/data';

    try {
      const res = await fetch(endpoint, {
        headers: getAuthHeaders({
          'x-user-email': email
        })
      });

      let data: any = null;
      try {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          data = await res.json();
        } else {
          const rawText = await res.text();
          data = JSON.parse(rawText);
        }
      } catch {
        data = null;
      }

      if (res.status === 401 || res.status === 403 || data?.isBlocked) {
        handleLogout();
        return;
      }

      if (!res.ok) {
        if (!options?.silent) {
          setSaveError(data?.error || 'Não foi possível carregar os dados do Supabase. Tente atualizar novamente.');
        }
        return;
      }

      if (activeSessionEmailRef.current !== normalizedEmail) {
        return;
      }

      if (data && dataMutationVersionRef.current === requestVersion) {
        if (!options?.silent) {
          setSaveError('');
        }
        if (targetYear && data._loadedYear) {
          fullHistoryLoadedRef.current = false;
          activeScopedYearRef.current = Number(data._loadedYear);
          updateUserDataState(data);
          cancelPendingHistoryHydration();
          historyHydrationTimerRef.current = setTimeout(() => {
            if (activeSessionEmailRef.current === normalizedEmail && !fullHistoryLoadedRef.current) {
              fetchUserData(email, { full: true, silent: true });
            }
          }, 900);
        } else {
          fullHistoryLoadedRef.current = true;
          activeScopedYearRef.current = null;
          updateUserDataState(data);
        }
      } else if (!targetYear && data && dataMutationVersionRef.current !== requestVersion) {
        // An edit occurred while hydrating in background; retry once mutations settle
        cancelPendingHistoryHydration();
        historyHydrationTimerRef.current = setTimeout(() => {
          if (activeSessionEmailRef.current === normalizedEmail && !fullHistoryLoadedRef.current) {
            fetchUserData(email, { full: true, silent: true });
          }
        }, 1500);
      }
    } catch (err) {
      console.error('Error fetching user data:', err);
      if (!options?.silent) {
        setSaveError('Falha de conexão ao buscar dados no servidor.');
      }
    }
  };

  const handleUpdateUserData = async (newData: Partial<UserData>): Promise<void> => {
    const baseData = userDataRef.current || userData;
    if (!currentUser || !baseData) {
      throw new Error('Sessão de usuário não inicializada.');
    }

    const writeVersion = ++dataMutationVersionRef.current;
    const merged = { ...baseData, ...newData };
    let handledConflictReload = false;

    setSaveError('');
    setSaveFailurePopup(null);
    updateUserDataState(merged); // Optimistic UI update using latest ref

    try {
      const granularMutation = detectGranularMutation(baseData as Record<string, any>, newData as Record<string, any>);
      const compactQuery = (granularMutation || fullHistoryLoadedRef.current) ? '?compact=1' : '';
      const endpoint = granularMutation
        ? `/api/user/entity/${granularMutation.entity}${compactQuery}`
        : `/api/user/data${compactQuery}`;
      const scopedYearToSend =
        !granularMutation && !fullHistoryLoadedRef.current && activeScopedYearRef.current !== null
          ? activeScopedYearRef.current
          : undefined;
      const payloadToSend = granularMutation
        ? {
            action: granularMutation.action,
            ...(granularMutation.item !== undefined ? { item: granularMutation.item } : {}),
            ...(granularMutation.items !== undefined ? { items: granularMutation.items } : {}),
            ...(granularMutation.id !== undefined ? { id: granularMutation.id } : {}),
            ...(granularMutation.ids !== undefined ? { ids: granularMutation.ids } : {}),
            ...(dataVersionRef.current ? { _expectedVersion: dataVersionRef.current } : {})
          }
        : {
            ...newData,
            ...(dataVersionRef.current ? { _expectedVersion: dataVersionRef.current } : {}),
            ...(scopedYearToSend ? { _scopedYear: scopedYearToSend } : {})
          };

      const requestBody = JSON.stringify(payloadToSend);
      const requestHeaders = getAuthHeaders({
        'Content-Type': 'application/json',
        'x-user-email': currentUser.email
      });

      const MAX_SAVE_ATTEMPTS = 3;
      let res: Response | null = null;
      let data: any = null;
      let lastFetchErr: any = null;

      for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt++) {
        if (attempt > 0) {
          await new Promise((resolve) => setTimeout(resolve, attempt === 1 ? 600 : 1400));
        }

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;

        try {
          res = await fetch(endpoint, {
            method: 'POST',
            headers: requestHeaders,
            body: requestBody,
            ...(controller ? { signal: controller.signal } : {})
          });
          if (timeoutId) clearTimeout(timeoutId);

          data = null;
          try {
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              data = await res.json();
            } else {
              const rawText = await res.text();
              data = JSON.parse(rawText);
            }
          } catch {
            data = null;
          }

          const serverMsg = typeof data?.error === 'string' ? data.error : '';
          const isTransientGatewayOrDb =
            (res.status === 502 || res.status === 503 || res.status === 504) &&
            !serverMsg.includes('não configurado');

          if (res.ok || !isTransientGatewayOrDb || attempt === MAX_SAVE_ATTEMPTS - 1) {
            lastFetchErr = null;
            break;
          }
        } catch (fetchErr: any) {
          if (timeoutId) clearTimeout(timeoutId);
          lastFetchErr = fetchErr;
          if (attempt === MAX_SAVE_ATTEMPTS - 1) {
            throw fetchErr;
          }
        }
      }

      if (!res) {
        throw lastFetchErr || new Error('Falha de rede ao gravar dados.');
      }

      if (res.status === 401 || data?.isBlocked || (res.status === 403 && !String(data?.error || '').includes('identificador'))) {
        handleLogout();
        throw new Error(data?.error || 'Sessão expirada. Faça login novamente.');
      }

      if (!res.ok) {
        if (res.status === 409) {
          handledConflictReload = true;
          await fetchUserData(currentUser.email, { full: true });
        } else if (dataMutationVersionRef.current === writeVersion) {
          updateUserDataState(baseData);
        }
        const serverError = typeof data?.error === 'string' && data.error.trim() ? data.error.trim() : '';
        const isHtmlResponse = !(res.headers.get('content-type') || '').includes('application/json') && !data;
        const msg = res.status === 409
          ? (serverError || 'Conflito de atualização detectado. Os dados foram recarregados do banco; tente gravar novamente.')
          : res.status === 403
          ? (serverError || 'Operação negada por segurança.')
          : isHtmlResponse
          ? 'A sessão de preview/servidor expirou ou ficou indisponível no navegador. Recarregue a página e tente gravar novamente.'
          : (serverError || 'Houve uma falha na gravação por instabilidade de conexão com o banco de dados. Por favor, tente gravar novamente.');
        setSaveError(msg);
        setSaveFailurePopup({
          title: 'Falha na gravação',
          message: msg
        });
        throw new Error(msg);
      }

      if (data?.data && dataMutationVersionRef.current === writeVersion) {
        if (!data.data._loadedYear) {
          fullHistoryLoadedRef.current = true;
          activeScopedYearRef.current = null;
        }
        updateUserDataState(data.data);
      } else if (data?._version) {
        dataVersionRef.current = data._version;
        if (userDataRef.current && dataMutationVersionRef.current === writeVersion) {
          userDataRef.current = { ...userDataRef.current, _version: data._version };
        }
      }
    } catch (err: any) {
      console.error('Error saving user data:', err);
      if (!handledConflictReload && dataMutationVersionRef.current === writeVersion) {
        updateUserDataState(baseData);
      }
      const errMsg = typeof err?.message === 'string' ? err.message.trim() : '';
      const isSpecificMsg =
        errMsg &&
        (errMsg.includes('instabilidade') ||
          errMsg.includes('Conflito') ||
          errMsg.includes('negada') ||
          errMsg.includes('Supabase') ||
          errMsg.includes('Sessão') ||
          errMsg.includes('sessão') ||
          errMsg.includes('inválid'));
      const msg = isSpecificMsg
        ? errMsg
        : 'Houve uma falha na gravação por instabilidade de conexão com o banco de dados. Por favor, tente gravar novamente.';
      setSaveError(msg);
      setSaveFailurePopup({
        title: 'Falha na gravação',
        message: msg
      });
      throw new Error(msg);
    }
  };

  const handleUpdateUserProfileInState = (name: string, address: string, phone: string, city?: string, state?: string, cpf?: string) => {
    if (!currentUser) return;
    const updated = {
      ...currentUser,
      name,
      address,
      phone,
      city: city !== undefined ? city : currentUser.city,
      state: state !== undefined ? state : currentUser.state,
      cpf: cpf !== undefined ? cpf : currentUser.cpf
    };
    setCurrentUser(updated);
  };

  // Auto-logout mechanism after 5 minutes (300,000 ms) of inactivity (in-memory tracker)
  useEffect(() => {
    if (!currentUser) return;

    const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
    let timer: NodeJS.Timeout;
    let lastActivityTime = Date.now();

    const performLogout = () => {
      clearTimeout(timer);
      cancelPendingHistoryHydration();
      activeSessionEmailRef.current = null;
      fullHistoryLoadedRef.current = false;
      activeScopedYearRef.current = null;
      clearAuthToken();
      clearLegacyLocalData();
      setCurrentUser(null);
      updateUserDataState(null);
      setCurrentPage('Início');
      setSubscriptionWarning('');
      setSaveError('');
      setInactivityNotice('Você foi desconectado automaticamente por inatividade. Faça login para continuar.');
    };

    const resetTimer = () => {
      clearTimeout(timer);
      lastActivityTime = Date.now();
      timer = setTimeout(performLogout, INACTIVITY_TIMEOUT_MS);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityTime >= INACTIVITY_TIMEOUT_MS) {
        performLogout();
        return;
      }
      if (now - lastActivityTime > 1000) {
        resetTimer();
      }
    };

    let lastWakePingAt = Date.now();
    const handleVisibilityOrFocus = () => {
      if (Date.now() - lastActivityTime >= INACTIVITY_TIMEOUT_MS) {
        performLogout();
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const now = Date.now();
      if (now - lastWakePingAt > 30_000) {
        lastWakePingAt = now;
        void fetch('/api/health', { cache: 'no-store' }).catch(() => {});
      }
    };

    resetTimer();

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearTimeout(timer);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [currentUser]);

  const handleLoginSuccess = (user: UserProfile, initialUserData?: UserData) => {
    clearLegacyLocalData();
    cancelPendingHistoryHydration();
    activeSessionEmailRef.current = user.email.toLowerCase().trim();
    if (initialUserData) {
      skipNextFetchUserDataRef.current = true;
      dataMutationVersionRef.current += 1;
      fullHistoryLoadedRef.current = !initialUserData._loadedYear;
      activeScopedYearRef.current = initialUserData._loadedYear ?? null;
      updateUserDataState(initialUserData);
    } else {
      fullHistoryLoadedRef.current = false;
      activeScopedYearRef.current = null;
    }
    setCurrentUser(user);
    setSubscriptionWarning('');
    setInactivityNotice('');
    setSaveError('');

    if (user.role === 'admin') {
      setCurrentPage('Administrador');
    } else {
      setCurrentPage('Início');
    }
  };

  const handleRedirectToSubscription = (user: UserProfile) => {
    clearLegacyLocalData();
    cancelPendingHistoryHydration();
    activeSessionEmailRef.current = user.email.toLowerCase().trim();
    setCurrentUser(user);
    setSubscriptionWarning('Sua assinatura não está ativa ou expirou! Por favor, ative um plano.');
    setInactivityNotice('');
    setSaveError('');
    setCurrentPage('Assinatura');
  };

  const handleLogout = () => {
    cancelPendingHistoryHydration();
    activeSessionEmailRef.current = null;
    fullHistoryLoadedRef.current = false;
    activeScopedYearRef.current = null;
    clearAuthToken();
    clearLegacyLocalData();
    setCurrentUser(null);
    updateUserDataState(null);
    setCurrentPage('Início');
    setSubscriptionWarning('');
    setInactivityNotice('');
    setSaveError('');
  };

  // Subscription gate check for normal users: faithful to expiration date and registration trial
  const isSubscriptionActive = () => {
    return isUserSubscriptionActive(currentUser);
  };

  // Render specific financial subpages
  const renderPageContent = () => {
    if (!currentUser) return null;

    // Gate all non-subscription pages for normal users
    const hasAccess = isSubscriptionActive();
    const isPublicPageForAuthed = ['Assinatura', 'Início', 'Home', 'Administrador', 'Dados pessoais'].includes(currentPage);

    if (!hasAccess && !isPublicPageForAuthed) {
      return (
        <SubscriptionPage
          user={currentUser}
          onUpdateUser={(updated) => {
            setCurrentUser(updated);
            setSubscriptionWarning('');
          }}
          message="É necessário escolher um plano para continuar utilizando este recurso."
        />
      );
    }

    // Routing
    switch (currentPage) {
      case 'Início':
      case 'Home':
        return (
          <Home
            userName={currentUser.name}
            isAdmin={currentUser.role === 'admin'}
            onNavigate={(page) => {
              setCurrentPage(page);
              setSidebarOpen(false);
            }}
            onOpenMenu={() => {
              setSidebarOpen(true);
              const sidebarEl = document.querySelector('aside');
              if (sidebarEl) {
                sidebarEl.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            floatingMenuEnabled={floatingMenuEnabled}
            onToggleFloatingMenu={handleToggleFloatingMenu}
          />
        );
      case 'Painel':
      case 'Dashboard':
        if (!userData) return <p className="text-xs text-slate-400">Carregando painel...</p>;
        return (
          <Dashboard
            userData={userData}
            onNavigate={(page) => {
              setCurrentPage(page);
              setSidebarOpen(false);
            }}
          />
        );
      case 'Receitas':
      case 'Receitas (Ganhos)':
      case 'Lançar Receitas (Ganhos)':
      case 'Receitas (Lançar Ganhos)':
        if (!userData) return null;
        return (
          <ReceitasPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Despesas':
      case 'Despesas (Gastos)':
      case 'Lançar Despesas (Gastos)':
      case 'Despesas (Lançar Gastos)':
        if (!userData) return null;
        return (
          <DespesasPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
            onNavigate={setCurrentPage}
          />
        );
      case 'Resumo mensal':
      case 'Resumo Mensal':
        if (!userData) return null;
        return (
          <ResumoMensalPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
            onNavigate={setCurrentPage}
          />
        );
      case 'Resumo Anual':
        if (!userData) return null;
        return (
          <ResumoAnualPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Investimentos':
      case 'Investimento':
        if (!userData) return null;
        return (
          <InvestimentosPage
            userData={userData}
            onUpdateUserData={handleUpdateUserData}
          />
        );
      case 'Objetivos':
      case 'Metas':
        if (!userData) return null;
        return (
          <MetasPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Viagens':
      case 'Viagem':
        if (!userData) return null;
        return (
          <ViagemPage
            userData={userData}
            onUpdateUserData={handleUpdateUserData}
          />
        );
      case 'Desejos':
        if (!userData) return null;
        return (
          <DesejosPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Plano de Ajuste':
      case 'Inconsistência financeira':
      case 'Plano de Ação para Déficit Orçamentário':
      case 'Plano de Ação para Inconsistência financeira':
      case 'P. A. desvio financeiro':
      case 'Melhoria financeira':
      case 'Ação de melhoria':
      case 'Ação para déficit':
        if (!userData) return null;
        return (
          <AcaoDeficitPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Lista de compras':
        if (!userData) return null;
        return (
          <ListaDeComprasPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Suporte':
        return <SuportePage />;
      
      // Configuration / Annual Budget
      case 'Orçamento anual':
      case 'Orçamento Anual':
      case 'Planejamento anual':
      case 'Plano anual':
        if (!userData) return null;
        return (
          <PlanejamentoAnualPage
            userData={userData}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
          />
        );
      case 'Tipo de recebimento':
      case 'Tipos de recebimento':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Tipo de Recebimento"
            description="Cadastre as opções que você utiliza para receber suas receitas (Pix, Transferência Bancária, Boleto, Depósito, Dinheiro, etc)."
            items={userData.receiptTypes || []}
            placeholder="Ex: Transferência Bancária"
            onUpdateItems={(items) => handleUpdateUserData({ receiptTypes: items })}
            onRenameItem={(oldVal, newVal) => {
              const currentList = userData.receiptTypes || [];
              const updatedTypes = currentList.map(t => t === oldVal ? newVal : t);
              const updatedIncomes = userData.incomes.map(i => i.paymentType === oldVal ? { ...i, paymentType: newVal } : i);
              return handleUpdateUserData({
                receiptTypes: updatedTypes,
                incomes: updatedIncomes
              });
            }}
          />
        );
      case 'Tipo de pagamento':
      case 'Tipos de pagamento':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Tipo de Pagamento"
            description="Cadastre as opções que você utiliza para pagar despesas (Cartão de Crédito, Cartão de Débito, Pix, Boleto, etc)."
            items={userData.paymentTypes || []}
            placeholder="Ex: Cartão de Débito"
            onUpdateItems={(items) => handleUpdateUserData({ paymentTypes: items })}
            onRenameItem={(oldVal, newVal) => {
              const currentList = userData.paymentTypes || [];
              const updatedTypes = currentList.map(t => t === oldVal ? newVal : t);
              const updatedExpenses = userData.expenses.map(e => e.paymentType === oldVal ? { ...e, paymentType: newVal } : e);
              return handleUpdateUserData({
                paymentTypes: updatedTypes,
                expenses: updatedExpenses
              });
            }}
          />
        );
      case 'Situação de recebimento':
      case 'Situações de recebimento':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Situação de Recebimento"
            description="Defina as tags de situação para acompanhar o status de recebimento de suas receitas (Recebido, Pendente, Atrasado, etc)."
            items={userData.receiptStatuses || []}
            placeholder="Ex: Em Cobrança"
            onUpdateItems={(items) => handleUpdateUserData({ receiptStatuses: items })}
            onRenameItem={(oldVal, newVal) => {
              const currentList = userData.receiptStatuses || [];
              const updatedStatuses = currentList.map(s => s === oldVal ? newVal : s);
              const updatedIncomes = userData.incomes.map(i => i.status === oldVal ? { ...i, status: newVal } : i);
              return handleUpdateUserData({
                receiptStatuses: updatedStatuses,
                incomes: updatedIncomes
              });
            }}
          />
        );
      case 'Situação de pagamento':
      case 'Situações de pagamento':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Situação de Pagamento"
            description="Defina as tags de situação para acompanhar contas em aberto ou já quitadas (Pago, Pendente, Atrasado, etc)."
            items={userData.paymentStatuses || []}
            placeholder="Ex: Em Análise"
            onUpdateItems={(items) => handleUpdateUserData({ paymentStatuses: items })}
            onRenameItem={(oldVal, newVal) => {
              const currentList = userData.paymentStatuses || [];
              const updatedStatuses = currentList.map(s => s === oldVal ? newVal : s);
              const updatedExpenses = userData.expenses.map(e => e.status === oldVal ? { ...e, status: newVal } : e);
              return handleUpdateUserData({
                paymentStatuses: updatedStatuses,
                expenses: updatedExpenses
              });
            }}
          />
        );
      case 'Categoria Receitas':
      case 'Cadastro Categoria Receitas':
      case 'Cadastro categoria Receitas':
      case 'Cadastro tipos de Receitas':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Categoria Receitas"
            description="Organize suas fontes de renda por categoria (Salário, Investimentos, Freelance, Bônus, etc)."
            items={userData.incomeCategories || []}
            placeholder="Ex: Aluguel Recebido"
            onUpdateItems={(items) => handleUpdateUserData({ incomeCategories: items })}
            onRenameItem={(oldVal, newVal) => {
              const currentList = userData.incomeCategories || [];
              const updatedCategories = currentList.map(c => c === oldVal ? newVal : c);
              const updatedIncomes = userData.incomes.map(i => i.category === oldVal ? { ...i, category: newVal } : i);
              return handleUpdateUserData({
                incomeCategories: updatedCategories,
                incomes: updatedIncomes
              });
            }}
          />
        );
      case 'Categoria Despesas':
      case 'Cadastro Categoria Despesas':
      case 'Cadastro categoria Despesas':
      case 'Cadastro tipos de Despesas':
        if (!userData) return null;
        return (
          <ListManagerPage
            title="Categoria Despesas"
            description="Agrupe seus custos mensais para entender onde você gasta mais (Moradia, Alimentação, Saúde, Transporte, etc)."
            items={userData.expenseCategories || []}
            placeholder="Ex: Serviços de Streaming"
            onUpdateItems={(items) => handleUpdateUserData({ expenseCategories: items })}
            onRenameItem={(oldVal, newVal) => {
              const updates = renameExpenseCategoryInUserData(userData, oldVal, newVal);
              return handleUpdateUserData(updates);
            }}
            onDeleteItem={(cat) => {
              const updates = removeExpenseCategoryFromUserData(userData, cat);
              return handleUpdateUserData(updates);
            }}
          />
        );
      case 'Tipos e Status Investimentos':
      case 'Tipos e status investimentos':
        if (!userData) return null;
        return (
          <InvestimentosConfigPage
            userData={userData}
            onUpdateUserData={handleUpdateUserData}
            onNavigate={(page) => {
              setCurrentPage(page);
              setSidebarOpen(false);
            }}
          />
        );
      case 'Modo app Web':
      case 'Modo App Web':
      case 'Modo app web':
        return (
          <ModoAppWebPage
            onNavigate={(page) => {
              setCurrentPage(page);
              setSidebarOpen(false);
            }}
          />
        );
      case 'Dados pessoais':
        return (
          <DadosPessoaisPage
            userData={userData || { incomes: [], expenses: [], actionPlans: [], shoppingList: [], annualPlanning: [], paymentTypes: [], paymentStatuses: [], incomeCategories: [], expenseCategories: [] }}
            userProfile={currentUser}
            onUpdateUserData={handleUpdateUserData}
            onUpdateUserProfile={handleUpdateUserProfileInState}
            onUserDataReplaced={updateUserDataState}
            onLogout={handleLogout}
          />
        );
      case 'Assinatura':
        return (
          <SubscriptionPage
            user={currentUser}
            onUpdateUser={(updated) => {
              setCurrentUser(updated);
              setSubscriptionWarning('');
            }}
            message={subscriptionWarning}
          />
        );
      case 'Administrador':
        if (currentUser.role !== 'admin') {
          return <p className="text-red-500 font-bold text-xs">Acesso restrito ao administrador!</p>;
        }
        return <AdminPage adminUser={currentUser} />;
      default:
        return (
          <Home
            userName={currentUser.name}
            isAdmin={currentUser.role === 'admin'}
            onNavigate={setCurrentPage}
            onOpenMenu={() => {
              setSidebarOpen(true);
              const sidebarEl = document.querySelector('aside');
              if (sidebarEl) {
                sidebarEl.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            floatingMenuEnabled={floatingMenuEnabled}
            onToggleFloatingMenu={handleToggleFloatingMenu}
          />
        );
    }
  };

  // If user is not logged in, render Login screen immediately
  if (!currentUser) {
    return (
      <div className="h-full w-full overflow-y-auto bg-slate-900">
        <Suspense fallback={null}>
          <OfflineModal />
        </Suspense>
        <Login
          onLoginSuccess={handleLoginSuccess}
          onRedirectToSubscription={handleRedirectToSubscription}
          inactivityNotice={inactivityNotice}
        />
      </div>
    );
  }

  // Sidebar navigation menu options structured as expected
  const menuItems = [
    { name: 'Início', icon: HomeIcon, type: 'link' },
    { name: 'Painel', icon: BarChart3, type: 'link' },
    { name: 'Resumo Mensal', icon: Calendar, type: 'link' },
    { name: 'Resumo Anual', icon: Layers, type: 'link' },
    { name: 'Receitas (Lançar Ganhos)', icon: TrendingUp, type: 'link' },
    { name: 'Despesas (Lançar Gastos)', icon: TrendingDown, type: 'link' },
    { name: 'Orçamento anual', icon: FileText, type: 'link' },
    { name: 'Plano de Ajuste', icon: AlertTriangle, type: 'link' },
    { name: 'Investimentos', icon: PiggyBank, type: 'link' },
    { name: 'Objetivos', icon: Target, type: 'link' },
    { name: 'Viagens', icon: Plane, type: 'link' },
    { name: 'Desejos', icon: Heart, type: 'link' },
    { name: 'Lista de compras', icon: ShoppingCart, type: 'link' },
  ];

  const configSubmenus = [
    { name: 'Tipo de recebimento', icon: Wallet },
    { name: 'Tipo de pagamento', icon: CreditCard },
    { name: 'Situação de recebimento', icon: CheckCircle2 },
    { name: 'Situação de pagamento', icon: CheckCircle },
    { name: 'Categoria Receitas', icon: TrendingUp },
    { name: 'Categoria Despesas', icon: TrendingDown },
    { name: 'Tipos e Status Investimentos', icon: Vault },
    { name: 'Modo app Web', icon: Globe },
  ];

  const dadosSubmenus = [
    { name: 'Dados pessoais', icon: User },
    { name: 'Assinatura', icon: Sparkles },
    { name: 'Suporte', icon: HelpCircle },
  ];

  return (
    <div className="flex h-screen w-full bg-slate-50 text-slate-900 font-sans overflow-hidden dark:bg-slate-950 dark:text-slate-100">
      <Suspense fallback={null}>
        <OfflineModal />
      </Suspense>

      {/* Botão de menu flutuante e arrastável para iPhones e dispositivos móveis (quando ativado) */}
      {floatingMenuEnabled && (
        <FloatingMenuButton
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(prev => !prev)}
        />
      )}
      
      {/* Backdrop overlay for mobile menu - closes menu when clicking outside */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm md:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
        />
      )}

      {/* SIDEBAR NAVIGATION - Responsive Drawer com largura ajustada */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 sm:w-72 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-800 transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        {/* Brand logo */}
        <div className="p-3 sm:p-3.5 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/50">
          <button
            type="button"
            onClick={() => {
              setCurrentPage('Início');
              setSidebarOpen(false);
            }}
            className="flex items-center cursor-pointer group text-left"
            title="Ir para o Início"
          >
            <FinanFlyLogo
              size={34}
              rounded="rounded-lg"
              shadow
              showWordmark
              subtitle="Gestão Financeira"
              className="transition-transform group-hover:scale-[1.02]"
            />
          </button>
          {/* Close button for mobile */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white md:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable menu links */}
        <nav ref={navRef} className="flex-1 px-2.5 py-2.5 space-y-1 overflow-y-auto custom-scrollbar relative">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const active = currentPage === item.name || 
              (item.name === 'Início' && currentPage === 'Home') || 
              (item.name === 'Painel' && currentPage === 'Dashboard') ||
              (item.name === 'Receitas (Lançar Ganhos)' && (currentPage === 'Receitas' || currentPage === 'Receitas (Ganhos)' || currentPage === 'Lançar Receitas (Ganhos)' || currentPage === 'Receitas (Lançar Ganhos)')) ||
              (item.name === 'Despesas (Lançar Gastos)' && (currentPage === 'Despesas' || currentPage === 'Despesas (Gastos)' || currentPage === 'Lançar Despesas (Gastos)' || currentPage === 'Despesas (Lançar Gastos)')) ||
              (item.name === 'Orçamento anual' && (currentPage === 'Orçamento anual' || currentPage === 'Orçamento Anual' || currentPage === 'Planejamento anual' || currentPage === 'Plano anual' || currentPage === 'Planejamento Anual')) ||
              (item.name === 'Plano de Ajuste' && (currentPage === 'Inconsistência financeira' || currentPage === 'P. A. desvio financeiro' || currentPage === 'Melhoria financeira' || currentPage === 'Ação de melhoria' || currentPage === 'Plano de Ação para Inconsistência financeira'));
            return (
              <div key={item.name}>
                <button
                  onClick={() => {
                    setCurrentPage(item.name);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm sm:text-[15px] font-medium transition-all ${
                    active
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/10 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <IconComponent className={`h-5 w-5 shrink-0 ${active ? 'text-white' : 'opacity-85'}`} />
                  <span className="truncate">{item.name}</span>
                </button>

                {/* Highlighted divider line below Plano de Ajuste */}
                {(item.name === 'Plano de Ajuste' || item.name === 'Inconsistência financeira' || item.name === 'P. A. desvio financeiro' || item.name === 'Melhoria financeira') && (
                  <div className="my-2 border-b border-slate-800 mx-1" />
                )}
              </div>
            );
          })}

          {/* Configurações Seção / Header */}
          <div ref={settingsSectionRef}>
            <div className="pt-2.5 pb-1">
              <button
                onClick={() => {
                  const next = !settingsExpanded;
                  setSettingsExpanded(next);
                  if (next) {
                    scrollToSection(settingsSectionRef);
                  }
                }}
                className="w-full flex items-center justify-between px-3 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                <span className="text-xs font-semibold tracking-wide">Configurações</span>
                <Settings className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {settingsExpanded && (
              <div className="space-y-1 pl-1">
                {configSubmenus.map((sub) => {
                  const Icon = sub.icon;
                  const active = currentPage === sub.name;
                  return (
                    <button
                      key={sub.name}
                      onClick={() => {
                        setCurrentPage(sub.name);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                        active
                          ? 'bg-slate-800 text-white font-bold'
                          : 'text-white/90 hover:bg-slate-800/50 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-white opacity-90" />
                      <span className="truncate text-white">{sub.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dados Seção / Header */}
          <div ref={dadosSectionRef}>
            <div className="pt-3 pb-1.5 border-t border-slate-800/80 mt-2">
              <button
                onClick={() => {
                  const next = !dadosExpanded;
                  setDadosExpanded(next);
                  if (next) {
                    scrollToSection(dadosSectionRef);
                  }
                }}
                className="w-full flex items-center justify-between px-3 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
              >
                <span className="text-xs font-semibold tracking-wide">Dados</span>
                <Database className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {dadosExpanded && (
              <div className="space-y-1 pl-1">
                {dadosSubmenus.map((sub) => {
                  const Icon = sub.icon;
                  const active = currentPage === sub.name;
                  return (
                    <button
                      key={sub.name}
                      onClick={() => {
                        setCurrentPage(sub.name);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                        active
                          ? 'bg-slate-800 text-white font-bold'
                          : 'text-white/90 hover:bg-slate-800/50 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-white opacity-90" />
                      <span className="truncate text-white">{sub.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Admin exclusive menu block */}
          {currentUser.role === 'admin' && (
            <div className="pt-3 mt-3 border-t border-slate-800/60">
              <span className="block px-3 text-xs uppercase tracking-wider text-rose-500 font-bold mb-1">
                Admin Area
              </span>
              <button
                onClick={() => {
                  setCurrentPage('Administrador');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm sm:text-[15px] font-medium transition-all ${
                  currentPage === 'Administrador'
                    ? 'bg-rose-950/40 text-rose-400 border border-rose-800 font-semibold'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Shield className="h-4.5 w-4.5 shrink-0 text-rose-500" />
                <span className="truncate">Administrador</span>
              </button>
            </div>
          )}
        </nav>

        {/* Profile indicator & log out option at the footer of sidebar */}
        <div className="p-3 border-t border-slate-800">
          <div className="bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/60">
            <div className="flex items-center gap-2.5">
              <div 
                className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0 select-none shadow-sm"
                title={`Iniciais: ${getUserInitials(currentUser.name, currentUser.email)}`}
              >
                {getUserInitials(currentUser.name, currentUser.email)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mt-0.5">
                  {currentUser.role === 'admin' ? 'Administrador ✓' : 'Membro'}
                </p>
              </div>
            </div>
            
            <button
              onClick={handleLogout}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-all"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair da Conta
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT PORTAL */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Top Header Row */}
        <header className="h-16 shrink-0 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 dark:bg-slate-900 dark:border-slate-800 z-10">
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Mobile menu hamburger */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 md:hidden dark:hover:bg-slate-800 dark:text-slate-300 cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            
            {/* Mobile-only logo icon next to hamburger */}
            <div 
              onClick={() => setCurrentPage('Início')} 
              className="flex items-center md:hidden cursor-pointer shrink-0"
              title="FinanFly Início"
            >
              <FinanFlyLogo size={30} rounded="rounded-lg" shadow />
            </div>

            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {currentPage}
            </h2>

            <span className={`hidden sm:inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-md border font-medium whitespace-nowrap shrink-0 ${
              currentUser.role === 'admin'
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/60'
                : isSubscriptionActive()
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60'
                : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/60'
            }`}>
              {currentUser.role === 'admin'
                ? 'Administrador'
                : isSubscriptionActive()
                ? 'Assinatura ativa'
                : 'Assinatura pendente'}
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-sm font-semibold shrink-0">
            {/* Modo Claro / Escuro */}
            <button
              onClick={() => setIsDark(!isDark)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={isDark ? "Mudar para Modo Claro" : "Mudar para Modo Escuro"}
            >
              {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-slate-700 dark:text-slate-200" />}
            </button>

            {/* Display profile initials in blue circle */}
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{currentUser.name}</div>
                <div className="text-xs font-normal text-slate-500 dark:text-slate-400 leading-tight">{currentUser.email}</div>
              </div>
              <div
                onClick={() => setCurrentPage('Dados pessoais')}
                className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold cursor-pointer hover:bg-blue-700 transition-colors select-none"
                title={`Perfil de ${currentUser.name} (${getUserInitials(currentUser.name, currentUser.email)})`}
              >
                {getUserInitials(currentUser.name, currentUser.email)}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable contents frame with Pull-to-Refresh support */}
        <PullToRefresh
          onRefresh={async () => {
            if (currentUser) {
              await Promise.all([
                fetchUserData(currentUser.email, { full: true }),
                refreshProfile(currentUser.email)
              ]);
            }
          }}
          className="flex-1 p-4 sm:p-6 md:p-8"
        >
          {saveError && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{saveError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveError('')}
                className="rounded-lg p-1 hover:bg-rose-200/60 dark:hover:bg-rose-900/60"
                aria-label="Fechar alerta"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <Suspense key={currentUser.email} fallback={<PageLoadingFallback />}>
            {renderPageContent()}
          </Suspense>
        </PullToRefresh>
      </main>

      {/* Popup Modal Centralizado de Falha na Gravação (Acima de todos os modais) */}
      {saveFailurePopup && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setSaveFailurePopup(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border-2 border-rose-500/40 dark:border-rose-500/50 shadow-2xl p-6 text-center space-y-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="save-failure-title"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div className="space-y-2">
              <h3 id="save-failure-title" className="text-lg font-extrabold text-slate-900 dark:text-white">
                {saveFailurePopup.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {saveFailurePopup.message}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nenhuma informação foi gravada localmente e seus dados preenchidos foram mantidos na tela para você tentar gravar novamente.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSaveFailurePopup(null)}
              className="w-full rounded-xl bg-rose-600 hover:bg-rose-500 text-white py-2.5 px-4 text-sm font-bold shadow-md shadow-rose-600/20 transition-colors cursor-pointer"
            >
              Entendi, tentar gravar novamente
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
