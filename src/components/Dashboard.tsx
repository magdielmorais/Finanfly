import React, { useState, useMemo, useRef, useEffect } from 'react';
import { UserData } from '../types';
import { buildCategoryMonthLaunchKeySet, getEffectiveMonthExpenseBudget } from '../utils/categoryUtils';
import {
  AnnualComparisonChart,
  TopItemsBarChart,
  ExpenseBudgetComparisonChart,
  ExpenseClassificationPieChart,
  Investment5YearTotalChart,
  Investment5YearStackedChart,
  InvestmentMonthlyDonutChart,
  TYPE_COLOR_MAP,
  STATUS_COLOR_MAP
} from './CustomChart';
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Wallet, 
  Filter, 
  Calendar, 
  Activity, 
  PieChart, 
  TrendingUp, 
  Layers, 
  Tag, 
  Trash2,
  LayoutDashboard,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

type DashboardTab = 'RESUMO' | 'GRAFICOS' | 'INVESTIMENTOS';

const TABS: {
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'RESUMO',
    label: 'Resumo Monetário',
    icon: LayoutDashboard,
  },
  {
    id: 'GRAFICOS',
    label: 'Resumo Financeiro',
    icon: PieChart,
  },
  {
    id: 'INVESTIMENTOS',
    label: 'Investimentos',
    icon: TrendingUp,
  },
];

interface DashboardProps {
  userData: UserData;
  onNavigate: (page: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ userData, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('RESUMO');
  const [filterType, setFilterType] = useState<'Receitas' | 'Despesas'>('Receitas');

  // References for mobile auto-centering of active tab card
  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<DashboardTab, HTMLButtonElement | null>>({
    RESUMO: null,
    GRAFICOS: null,
    INVESTIMENTOS: null
  });

  const scrollToCenterTab = (tabId: DashboardTab) => {
    const tabEl = tabRefs.current[tabId];
    const container = tabsContainerRef.current;
    if (!tabEl || !container) return;

    // Calculate center position horizontally in the tabs container
    const containerWidth = container.clientWidth;
    const tabOffsetLeft = tabEl.offsetLeft;
    const tabWidth = tabEl.clientWidth;
    const targetScrollLeft = tabOffsetLeft - (containerWidth / 2) + (tabWidth / 2);

    container.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: 'smooth'
    });
  };

  useEffect(() => {
    // Automatically center active tab card on tab change (via click or swipe)
    scrollToCenterTab(activeTab);
  }, [activeTab]);

  // Swipe gesture touch state
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const isIgnoredTouchRef = useRef<boolean>(false);

  const tabOrder: DashboardTab[] = ['RESUMO', 'GRAFICOS', 'INVESTIMENTOS'];

  // Check if touch target or any ancestor is a chart or container with internal horizontal/vertical scroll
  const isInsideScrollableChartOrElement = (target: EventTarget | null): boolean => {
    if (!target) return false;
    let el: Element | null = null;
    if (target instanceof Element) {
      el = target;
    } else if ((target as any)?.parentElement instanceof Element) {
      el = (target as any).parentElement;
    }
    if (!el) return false;

    // 1. Explicitly marked scrollable chart elements or custom scroll containers
    if (el.closest('[data-no-swipe="true"], [data-chart-scrollable="true"]')) {
      return true;
    }

    // 2. Check if inside a container with internal scrolling (horizontal or vertical)
    const scrollContainer = el.closest(
      '.overflow-x-auto, .overflow-x-scroll, .overflow-y-auto, .overflow-y-scroll, .overflow-auto, .custom-scrollbar'
    );
    if (scrollContainer) {
      // Exclude top-level page body or non-overflowing containers
      if (scrollContainer === document.body || scrollContainer.id === 'root') {
        return false;
      }
      const isHorizontalScrollable = scrollContainer.scrollWidth > scrollContainer.clientWidth + 8;
      const isVerticalScrollable = scrollContainer.scrollHeight > scrollContainer.clientHeight + 8;
      if (isHorizontalScrollable || isVerticalScrollable) {
        return true;
      }
    }

    return false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    // If the touch originated inside any chart or container with internal scrolling, let that component scroll natively
    if (isInsideScrollableChartOrElement(e.target)) {
      isIgnoredTouchRef.current = true;
      setTouchStartX(null);
      setTouchStartY(null);
      return;
    }

    isIgnoredTouchRef.current = false;
    setTouchStartX(e.targetTouches[0].clientX);
    setTouchStartY(e.targetTouches[0].clientY);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isIgnoredTouchRef.current || touchStartX === null || touchStartY === null) {
      isIgnoredTouchRef.current = false;
      setTouchStartX(null);
      setTouchStartY(null);
      return;
    }

    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaX = touchStartX - touchEndX;
    const deltaY = touchStartY - touchEndY;

    // Responsive swipe threshold of 35px and predominantly horizontal movement
    if (Math.abs(deltaX) > 35 && Math.abs(deltaX) > Math.abs(deltaY) * 0.6) {
      const currentIndex = tabOrder.indexOf(activeTab);
      if (deltaX > 0) {
        // Swiped Left (finger moved right to left) -> Navigate to Next Tab
        if (currentIndex < tabOrder.length - 1) {
          const nextTab = tabOrder[currentIndex + 1];
          setActiveTab(nextTab);
          scrollToCenterTab(nextTab);
        }
      } else {
        // Swiped Right (finger moved left to right) -> Navigate to Previous Tab
        if (currentIndex > 0) {
          const prevTab = tabOrder[currentIndex - 1];
          setActiveTab(prevTab);
          scrollToCenterTab(prevTab);
        }
      }
    }

    setTouchStartX(null);
    setTouchStartY(null);
    isIgnoredTouchRef.current = false;
  };

  // New state variables for filters
  const [selectedKpiYear, setSelectedKpiYear] = useState<string>(new Date().getFullYear().toString());
  const [selectedKpiMonth, setSelectedKpiMonth] = useState<string>(new Date().getMonth().toString());
  const [budgetComparisonYear, setBudgetComparisonYear] = useState<number>(new Date().getFullYear());
  const [recentFilter, setRecentFilter] = useState<'Todos' | 'Receitas' | 'Despesas'>('Todos');
  const [classificationMonth, setClassificationMonth] = useState<number>(new Date().getMonth());
  const [classificationYear, setClassificationYear] = useState<number>(new Date().getFullYear());

  // Investment filters state
  const [investmentMonth, setInvestmentMonth] = useState<number>(new Date().getMonth());
  const [investmentYear, setInvestmentYear] = useState<number>(new Date().getFullYear());

  const fiveYears = useMemo(() => {
    const current = new Date().getFullYear();
    return [current - 4, current - 3, current - 2, current - 1, current];
  }, []);

  // Investments list from userData
  const investments = useMemo(() => userData.investments || [], [userData.investments]);

  // Helper to extract year and month reliably across YYYY-MM-DD, DD/MM/YYYY or ISO formats
  const getYearAndMonth = (d?: string): { year: number; month: number } => {
    if (!d) return { year: -1, month: -1 };
    if (d.includes('/')) {
      const parts = d.split('/');
      if (parts.length === 3) {
        return { year: parseInt(parts[2], 10), month: parseInt(parts[1], 10) - 1 };
      }
    } else if (d.includes('-')) {
      const parts = d.split('-');
      if (parts.length >= 2) {
        return { year: parseInt(parts[0], 10), month: parseInt(parts[1], 10) - 1 };
      }
    }
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) {
      return { year: parsed.getFullYear(), month: parsed.getMonth() };
    }
    return { year: -1, month: -1 };
  };

  // 5-Year total investments data
  const investment5YearTotals = useMemo(() => {
    return fiveYears.map(year => {
      const total = investments
        .filter(inv => getYearAndMonth(inv.date).year === year)
        .reduce((sum, inv) => sum + (inv.value || 0), 0);
      return { year, total };
    });
  }, [investments, fiveYears]);

  // All investment types available
  const allInvestmentTypes = useMemo(() => {
    const typesSet = new Set<string>();
    investments.forEach(inv => { if (inv.type) typesSet.add(inv.type); });
    if (userData.investmentTypes) {
      userData.investmentTypes.forEach(t => typesSet.add(t));
    }
    if (typesSet.size === 0) {
      ['Ações', 'FIIs', 'Renda Fixa', 'Tesouro Direto', 'CDB / RDB', 'Criptomoedas', 'Fundos', 'Outros'].forEach(t => typesSet.add(t));
    }
    return Array.from(typesSet);
  }, [investments, userData.investmentTypes]);

  // 5-Year investment breakdown by type
  const investment5YearTypesData = useMemo(() => {
    return fiveYears.map(year => {
      const yearInvs = investments.filter(inv => getYearAndMonth(inv.date).year === year);
      const totalsMap: Record<string, number> = {};
      let grandTotal = 0;
      yearInvs.forEach(inv => {
        const t = inv.type || 'Outros';
        totalsMap[t] = (totalsMap[t] || 0) + (inv.value || 0);
        grandTotal += (inv.value || 0);
      });
      return { year, totalsMap, grandTotal };
    });
  }, [investments, fiveYears]);

  // All investment statuses available
  const allInvestmentStatuses = useMemo(() => {
    const statusesSet = new Set<string>();
    investments.forEach(inv => { if (inv.status) statusesSet.add(inv.status); });
    if (userData.investmentStatuses) {
      userData.investmentStatuses.forEach(s => statusesSet.add(s));
    }
    if (statusesSet.size === 0) {
      ['Ativo', 'Resgatado', 'Em Andamento', 'Pendente'].forEach(s => statusesSet.add(s));
    }
    return Array.from(statusesSet);
  }, [investments, userData.investmentStatuses]);

  // 5-Year investment breakdown by status
  const investment5YearStatusesData = useMemo(() => {
    return fiveYears.map(year => {
      const yearInvs = investments.filter(inv => getYearAndMonth(inv.date).year === year);
      const totalsMap: Record<string, number> = {};
      let grandTotal = 0;
      yearInvs.forEach(inv => {
        const s = inv.status || 'Ativo';
        totalsMap[s] = (totalsMap[s] || 0) + (inv.value || 0);
        grandTotal += (inv.value || 0);
      });
      return { year, totalsMap, grandTotal };
    });
  }, [investments, fiveYears]);

  // Selected month/year investment breakdown by Type
  const monthlyInvestmentTypesData = useMemo(() => {
    const filtered = investments.filter(inv => {
      const parsed = getYearAndMonth(inv.date);
      return parsed.year === investmentYear && parsed.month === investmentMonth;
    });

    const totalsMap: Record<string, number> = {};
    let totalVal = 0;
    filtered.forEach(inv => {
      const t = inv.type || 'Outros';
      totalsMap[t] = (totalsMap[t] || 0) + (inv.value || 0);
      totalVal += (inv.value || 0);
    });

    const list = Object.keys(totalsMap).map((typeKey) => {
      const info = TYPE_COLOR_MAP[typeKey] || { color: '#64748b', bgClass: 'bg-slate-500' };
      return {
        name: typeKey,
        value: totalsMap[typeKey],
        color: info.color,
        bgClass: info.bgClass
      };
    });

    return { list, totalVal };
  }, [investments, investmentMonth, investmentYear]);

  // Selected month/year investment breakdown by Status
  const monthlyInvestmentStatusesData = useMemo(() => {
    const filtered = investments.filter(inv => {
      const parsed = getYearAndMonth(inv.date);
      return parsed.year === investmentYear && parsed.month === investmentMonth;
    });

    const totalsMap: Record<string, number> = {};
    let totalVal = 0;
    filtered.forEach(inv => {
      const s = inv.status || 'Ativo';
      totalsMap[s] = (totalsMap[s] || 0) + (inv.value || 0);
      totalVal += (inv.value || 0);
    });

    const list = Object.keys(totalsMap).map((statusKey) => {
      const info = STATUS_COLOR_MAP[statusKey] || { color: '#8b5cf6', bgClass: 'bg-purple-500' };
      return {
        name: statusKey,
        value: totalsMap[statusKey],
        color: info.color,
        bgClass: info.bgClass
      };
    });

    return { list, totalVal };
  }, [investments, investmentMonth, investmentYear]);

  // Extract available years dynamically
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    userData.incomes.forEach(inc => {
      if (inc.date) {
        const y = new Date(inc.date).getFullYear();
        if (y) years.add(y);
      }
    });
    userData.expenses.forEach(exp => {
      if (exp.date) {
        const y = new Date(exp.date).getFullYear();
        if (y) years.add(y);
      }
    });
    // Add current year as dynamic baseline
    years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [userData.incomes, userData.expenses]);

  // Adjust budgetComparisonYear if current selection is not available
  useMemo(() => {
    if (availableYears.length > 0 && !availableYears.includes(budgetComparisonYear)) {
      setBudgetComparisonYear(availableYears[0]);
    }
  }, [availableYears]);

  // 1. Calculate Core KPI Counters with year and month filter
  const totals = useMemo(() => {
    const filteredIncomes = userData.incomes.filter(inc => {
      if (!inc.date) return false;
      const parts = inc.date.split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const matchesYear = selectedKpiYear === 'all' || y === parseInt(selectedKpiYear, 10);
        const matchesMonth = selectedKpiMonth === 'all' || m === parseInt(selectedKpiMonth, 10);
        return matchesYear && matchesMonth;
      }
      return false;
    });

    const filteredExpenses = userData.expenses.filter(exp => {
      if (!exp.date) return false;
      const parts = exp.date.split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const matchesYear = selectedKpiYear === 'all' || y === parseInt(selectedKpiYear, 10);
        const matchesMonth = selectedKpiMonth === 'all' || m === parseInt(selectedKpiMonth, 10);
        return matchesYear && matchesMonth;
      }
      return false;
    });

    const totalIncomes = filteredIncomes.reduce((acc, curr) => acc + curr.value, 0);
    const totalExpenses = filteredExpenses.reduce((acc, curr) => acc + curr.value, 0);
    return {
      incomes: totalIncomes,
      expenses: totalExpenses,
      balance: totalIncomes - totalExpenses
    };
  }, [userData.incomes, userData.expenses, selectedKpiYear, selectedKpiMonth]);

  const launchKeySet = useMemo(() => buildCategoryMonthLaunchKeySet(userData.expenses), [userData.expenses]);

  // Calculate Total Budgeted based on annual planning and selected filters
  const totalBudgeted = useMemo(() => {
    const plans = selectedKpiYear === 'all'
      ? userData.annualPlanning
      : userData.annualPlanning.filter(p => p.year === parseInt(selectedKpiYear, 10));

    let total = 0;
    plans.forEach(plan => {
      plan.monthlyBudgets.forEach(mb => {
        if (selectedKpiMonth === 'all' || mb.month === parseInt(selectedKpiMonth, 10)) {
          total += getEffectiveMonthExpenseBudget(
            plan.year,
            mb.month,
            mb,
            userData.expenseCategories,
            launchKeySet
          );
        }
      });
    });
    return total;
  }, [userData.annualPlanning, userData.expenseCategories, launchKeySet, selectedKpiYear, selectedKpiMonth]);

  // 2. Aggregate Incomes, Expenses, and Budgeted for the last 5 Years (Current year first on the left, then descending)
  const annualData = useMemo(() => {
    return fiveYears.map(year => {
      const yearIncomes = userData.incomes
        .filter(item => new Date(item.date).getFullYear() === year)
        .reduce((sum, item) => sum + item.value, 0);

      const yearExpenses = userData.expenses
        .filter(item => new Date(item.date).getFullYear() === year)
        .reduce((sum, item) => sum + item.value, 0);

      const yearPlan = userData.annualPlanning.find(p => p.year === year);
      let yearBudgeted = 0;
      if (yearPlan) {
        yearPlan.monthlyBudgets.forEach(mb => {
          yearBudgeted += getEffectiveMonthExpenseBudget(
            year,
            mb.month,
            mb,
            userData.expenseCategories,
            launchKeySet
          );
        });
      }

      return {
        year,
        income: yearIncomes,
        budgeted: yearBudgeted,
        expense: yearExpenses
      };
    });
  }, [userData, fiveYears, launchKeySet]);

  // Monthly comparison data for budgeted vs realized expenses vs balance
  const monthlyExpenseComparisonData = useMemo(() => {
    const months = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];
    
    const yearPlan = userData.annualPlanning.find(p => p.year === budgetComparisonYear);
    
    return months.map((monthName, idx) => {
      const monthBudget = yearPlan?.monthlyBudgets.find(b => b.month === idx);
      const budgeted = getEffectiveMonthExpenseBudget(
        budgetComparisonYear,
        idx,
        monthBudget,
        userData.expenseCategories,
        launchKeySet
      );
      
      const realized = userData.expenses
        .filter(exp => {
          if (!exp.date) return false;
          let y = -1;
          let m = -1;
          if (exp.date.includes('/')) {
            const parts = exp.date.split('/');
            if (parts.length === 3) {
              y = parseInt(parts[2], 10);
              m = parseInt(parts[1], 10) - 1;
            }
          } else if (exp.date.includes('-')) {
            const parts = exp.date.split('-');
            if (parts.length >= 2) {
              y = parseInt(parts[0], 10);
              m = parseInt(parts[1], 10) - 1;
            }
          }
          return y === budgetComparisonYear && m === idx;
        })
        .reduce((sum, item) => sum + item.value, 0);

      const balance = budgeted - realized;
        
      return {
        month: monthName,
        budgeted,
        realized,
        balance
      };
    });
  }, [userData.annualPlanning, userData.expenses, budgetComparisonYear]);

  // Expense Classification Pie Chart Data for selected month/year
  const classificationData = useMemo(() => {
    let fixo = 0;
    let variavel = 0;
    let eventual = 0;

    userData.expenses.forEach(exp => {
      if (!exp.date) return;
      let y = -1;
      let m = -1;
      if (exp.date.includes('/')) {
        const parts = exp.date.split('/');
        if (parts.length === 3) {
          y = parseInt(parts[2], 10);
          m = parseInt(parts[1], 10) - 1;
        }
      } else if (exp.date.includes('-')) {
        const parts = exp.date.split('-');
        if (parts.length >= 2) {
          y = parseInt(parts[0], 10);
          m = parseInt(parts[1], 10) - 1;
        }
      }

      if (y === classificationYear && m === classificationMonth) {
        const classif = (exp.classification || 'Fixo').trim().toLowerCase();
        if (classif.includes('variáv') || classif.includes('variavel')) {
          variavel += exp.value;
        } else if (classif.includes('eventual')) {
          eventual += exp.value;
        } else {
          fixo += exp.value;
        }
      }
    });

    return [
      { name: 'Fixo', value: fixo, color: '#3b82f6', bgClass: 'bg-blue-500' },
      { name: 'Variável', value: variavel, color: '#f59e0b', bgClass: 'bg-amber-500' },
      { name: 'Eventual', value: eventual, color: '#a855f7', bgClass: 'bg-purple-500' }
    ];
  }, [userData.expenses, classificationMonth, classificationYear]);

  const classificationTotal = useMemo(() => {
    return classificationData.reduce((acc, curr) => acc + curr.value, 0);
  }, [classificationData]);

  // 3. Extract the last 10 greatest incomes & expenses for Top Items Chart
  const topIncomes = useMemo(() => {
    return userData.incomes.map(inc => ({
      description: inc.description,
      value: inc.value,
      date: inc.date,
      category: inc.category,
      type: 'receita' as const
    }));
  }, [userData.incomes]);

  const topExpenses = useMemo(() => {
    return userData.expenses.map(exp => ({
      description: exp.description,
      value: exp.value,
      date: exp.date,
      category: exp.category,
      type: 'despesa' as const
    }));
  }, [userData.expenses]);

  // 4. Combined transactions sorted by date descending (data mais atual em cima seguida pelas demais)
  const recentTransactions = useMemo(() => {
    let combined: any[] = [];
    if (recentFilter === 'Todos' || recentFilter === 'Receitas') {
      combined = [...combined, ...userData.incomes.map(inc => ({ ...inc, type: 'receita' as const }))];
    }
    if (recentFilter === 'Todos' || recentFilter === 'Despesas') {
      combined = [...combined, ...userData.expenses.map(exp => ({ ...exp, type: 'despesa' as const }))];
    }

    const parseDateSafe = (d?: string): number => {
      if (!d) return 0;
      if (/^\d{2}\/\d{2}\/\d{4}/.test(d)) {
        const [day, month, year] = d.split('/');
        return new Date(`${year}-${month}-${day}T00:00:00`).getTime() || 0;
      }
      const cleanDate = d.includes('T') ? d : `${d}T00:00:00`;
      const time = new Date(cleanDate).getTime();
      return isNaN(time) ? 0 : time;
    };

    return combined
      .sort((a, b) => {
        const timeA = parseDateSafe(a.date);
        const timeB = parseDateSafe(b.date);
        if (timeB !== timeA) {
          return timeB - timeA; // data mais atual em cima
        }
        return (b.value || 0) - (a.value || 0);
      })
      .slice(0, 10);
  }, [userData.incomes, userData.expenses, recentFilter]);

  const kpiPeriodLabel = useMemo(() => {
    if (selectedKpiMonth === 'all' && selectedKpiYear === 'all') {
      return 'Todo o histórico cadastrado';
    }
    if (selectedKpiMonth === 'all') {
      return `Ano de ${selectedKpiYear}`;
    }
    const mName = MONTH_NAMES[parseInt(selectedKpiMonth, 10)] || '';
    if (selectedKpiYear === 'all') {
      return `${mName} (todos os anos)`;
    }
    return `${mName} de ${selectedKpiYear}`;
  }, [selectedKpiMonth, selectedKpiYear]);

  return (
    <div 
      className="space-y-6 animate-fade-in touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Title above tabs: Painel Financeiro */}
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          Painel Financeiro
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
          Aqui estão detalhes de suas finanças que auxiliará em melhor entendimento e tomadas de decisões!
        </p>
      </div>

      {/* Segmented Navigation Bar */}
      <div className="space-y-2">
        <div
          ref={tabsContainerRef}
          className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none scroll-smooth snap-x snap-mandatory"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[tab.id] = el; }}
                id={`tab-dashboard-${tab.id.toLowerCase()}`}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  scrollToCenterTab(tab.id);
                }}
                className={`relative flex-1 min-w-[165px] sm:min-w-0 flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-lg font-semibold text-xs sm:text-sm transition-colors duration-150 cursor-pointer select-none snap-center whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-blue-600 dark:text-blue-400'}`} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile Swipe Hint */}
        <div className="sm:hidden flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 py-0.5">
          <ChevronLeft className="h-3 w-3 opacity-70" />
          <span>Deslize para navegar entre as abas</span>
          <ChevronRight className="h-3 w-3 opacity-70" />
        </div>
      </div>

      {/* Swipeable Tab Content Area */}
      <div
        className="touch-pan-y min-w-0"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait">
          {/* TAB 1: RESUMO FINANCEIRO */}
          {activeTab === 'RESUMO' && (
            <motion.div
              key="RESUMO"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {/* Hairline Section Header */}
              <div className="relative my-3 flex items-center justify-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                <span className="absolute bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Resumo Monetário Geral
                </span>
              </div>

              {/* KPI Filter Bar (Mês e Ano selecionados com mês e ano atuais por padrão) */}
              <div className="flex flex-wrap items-center justify-between bg-slate-100/60 p-4 rounded-xl dark:bg-slate-900/60 border border-slate-200/40 dark:border-slate-800/40 text-xs sm:text-sm gap-3">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-bold uppercase text-xs">
                  <Filter className="h-4 w-4 text-slate-400 shrink-0" />
                  Filtrar Painel de Controle (Receitas/Despesas/Saldo)
                </div>
                
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 dark:text-slate-300 font-semibold text-xs sm:text-sm">Mês:</span>
                    <select
                      value={selectedKpiMonth}
                      onChange={(e) => setSelectedKpiMonth(e.target.value)}
                      className="rounded-lg border border-slate-200/50 bg-white px-2.5 py-1.5 font-bold text-slate-800 focus:outline-none dark:border-slate-800/50 dark:bg-slate-950 dark:text-white text-xs sm:text-sm"
                    >
                      <option value="all">Todos os Meses</option>
                      {MONTH_NAMES.map((name, idx) => (
                        <option key={idx} value={idx.toString()}>{name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-600 dark:text-slate-300 font-semibold text-xs sm:text-sm">Ano:</span>
                    <select
                      value={selectedKpiYear}
                      onChange={(e) => setSelectedKpiYear(e.target.value)}
                      className="rounded-lg border border-slate-200/50 bg-white px-2.5 py-1.5 font-bold text-slate-800 focus:outline-none dark:border-slate-800/50 dark:bg-slate-950 dark:text-white text-xs sm:text-sm"
                    >
                      <option value="all">Todos os Anos</option>
                      {availableYears.map(y => (
                        <option key={y} value={y.toString()}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedKpiMonth(new Date().getMonth().toString());
                      setSelectedKpiYear(new Date().getFullYear().toString());
                    }}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      selectedKpiMonth !== new Date().getMonth().toString() || selectedKpiYear !== new Date().getFullYear().toString()
                        ? 'border-red-200 hover:border-red-300 bg-red-50 hover:bg-red-100 text-red-600 dark:border-red-950 dark:bg-red-950/30 dark:hover:bg-red-950/50 dark:text-red-400'
                        : 'border-slate-200/60 bg-white text-slate-400 hover:text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:hover:text-slate-200'
                    }`}
                    title="Redefinir filtros para o mês e ano atuais"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Movement Cards Group */}
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Income Card */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Total de Receitas</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                      <ArrowUpRight className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      R$ {totals.incomes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {kpiPeriodLabel}
                    </p>
                  </div>
                </div>

                {/* Expenses Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Total de Despesas</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                      <ArrowDownRight className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      R$ {totals.expenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {kpiPeriodLabel}
                    </p>
                  </div>
                </div>

                {/* Saldo Receitas x Despesas Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Saldo Receitas x Despesas</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                      <Wallet className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <h3 className={`text-xl font-bold font-mono tabular-nums ${
                      Math.abs(totals.balance) < 0.005
                        ? 'text-slate-400 dark:text-slate-500 font-normal'
                        : totals.balance > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}>
                      R$ {totals.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Total de Receitas (-) Total de Despesas
                    </p>
                  </div>
                </div>
              </div>

              {/* Hairline Divider */}
              <div className="relative my-5 flex items-center justify-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                <span className="absolute bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Orçamento vs Execução Financeira
                </span>
              </div>

              {/* Budget & Consolidated Cards Group */}
              <div className="grid gap-4 sm:grid-cols-3">
                {/* Total Orçado Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Total Orçado</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                      <Calendar className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <h3 className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono tabular-nums">
                      R$ {totalBudgeted.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Orçado · {kpiPeriodLabel}
                    </p>
                  </div>
                </div>

                {/* Total Realizado Card */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Total Realizado</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                      <ArrowDownRight className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white font-mono">
                      R$ {totals.expenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Realizado · {kpiPeriodLabel}
                    </p>
                  </div>
                </div>

                {/* Saldo Consolidado Card */}
                <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Saldo Consolidado</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                      <Wallet className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2.5">
                    {(() => {
                      const consolidatedBalance = totalBudgeted - totals.expenses;
                      return (
                        <h3 className={`text-xl font-bold font-mono ${consolidatedBalance >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          R$ {consolidatedBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </h3>
                      );
                    })()}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Total Orçado (-) Total Realizado
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: GRÁFICOS FINANCEIROS */}
          {activeTab === 'GRAFICOS' && (
            <motion.div
              key="GRAFICOS"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* Hairline Section Header */}
              <div className="relative my-3 flex items-center justify-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                <span className="absolute bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Resumo Financeiro e Gráficos
                </span>
              </div>

              {/* Main Charts Area */}
              <div className="grid gap-6 lg:grid-cols-2 min-w-0">
                {/* 1. Annual Chart Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4 dark:border-slate-800/60">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-blue-500" />
                      Gráfico Comparativo Anual (Últimos 5 Anos)
                    </h3>
                    <span className="text-xs md:text-sm font-bold text-slate-900 dark:text-slate-100">{fiveYears[0]} - {fiveYears[fiveYears.length - 1]}</span>
                  </div>
                  <AnnualComparisonChart data={annualData} />
                </div>

                {/* 2. Budget vs Realized Expense Comparison Chart Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800/60">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                      <Activity className="h-4 w-4 text-blue-500" />
                      Despesas: Orçado vs Realizado
                    </h3>
                    
                    {/* Year Filter Select */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs md:text-sm font-bold text-slate-900 dark:text-slate-100">Ano:</span>
                      <select
                        value={budgetComparisonYear}
                        onChange={(e) => setBudgetComparisonYear(parseInt(e.target.value, 10))}
                        className="rounded-lg border border-slate-200/50 bg-white px-2 py-1 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none dark:border-slate-800/50 dark:bg-slate-900 dark:text-white"
                      >
                        {availableYears.map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setBudgetComparisonYear(new Date().getFullYear())}
                        className="p-1 rounded-md border border-slate-200/50 hover:border-red-300 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors dark:border-slate-800/50 dark:bg-slate-900 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        title="Limpar filtro de ano"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <ExpenseBudgetComparisonChart data={monthlyExpenseComparisonData} />
                </div>

                {/* 3. Expense Classification Pie Chart Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800/60">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                      <PieChart className="h-4 w-4 text-blue-500" />
                      Classificação das Despesas ({MONTH_NAMES[classificationMonth]}/{classificationYear})
                    </h3>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Month Selector */}
                      <select
                        value={classificationMonth}
                        onChange={(e) => setClassificationMonth(parseInt(e.target.value, 10))}
                        className="rounded-lg border border-slate-200/50 bg-white px-2 py-1 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none dark:border-slate-800/50 dark:bg-slate-900 dark:text-white"
                      >
                        {MONTH_NAMES.map((mName, idx) => (
                          <option key={idx} value={idx}>{mName}</option>
                        ))}
                      </select>

                      {/* Year Selector */}
                      <select
                        value={classificationYear}
                        onChange={(e) => setClassificationYear(parseInt(e.target.value, 10))}
                        className="rounded-lg border border-slate-200/50 bg-white px-2 py-1 text-xs md:text-sm font-semibold text-slate-800 focus:outline-none dark:border-slate-800/50 dark:bg-slate-900 dark:text-white"
                      >
                        {availableYears.map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setClassificationMonth(new Date().getMonth());
                          setClassificationYear(new Date().getFullYear());
                        }}
                        className="p-1 rounded-md border border-slate-200/50 hover:border-red-300 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors dark:border-slate-800/50 dark:bg-slate-900 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        title="Limpar filtros (voltar ao mês/ano atual)"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <ExpenseClassificationPieChart data={classificationData} totalValue={classificationTotal} />
                </div>

                {/* 4. Top 10 Items Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden w-full">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4 dark:border-slate-800/60">
                    <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                      <Filter className="h-4 w-4 text-blue-500" />
                      Maiores Lançamentos (Top 10)
                    </h3>
                    {/* Filter buttons - only Receitas and Despesas */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg dark:bg-slate-800">
                        {(['Receitas', 'Despesas'] as const).map(type => (
                          <button
                            key={type}
                            onClick={() => setFilterType(type)}
                            className={`px-3 py-1.5 text-xs md:text-sm font-semibold rounded-md transition-all ${
                              filterType === type
                                ? 'bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-white'
                                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setFilterType('Receitas')}
                        className="p-1.5 rounded-md border border-slate-200/50 hover:border-red-300 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors dark:border-slate-800/50 dark:bg-slate-900 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        title="Limpar filtro"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <TopItemsBarChart incomes={topIncomes} expenses={topExpenses} filter={filterType} />
                </div>
              </div>

              {/* Recent Activity List */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-3.5 dark:border-slate-800/60">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <Activity className="h-4 w-4 text-blue-500" />
                    Lançamentos Recentes
                  </h3>
                  {/* Recent transaction filter buttons */}
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg dark:bg-slate-800">
                      {(['Todos', 'Receitas', 'Despesas'] as const).map(type => (
                        <button
                          key={type}
                          onClick={() => setRecentFilter(type)}
                          className={`px-3 py-1.5 text-xs md:text-sm font-semibold rounded-md transition-all ${
                            recentFilter === type
                              ? 'bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-white'
                              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecentFilter('Todos')}
                      className="p-1.5 rounded-md border border-slate-200/50 hover:border-red-300 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors dark:border-slate-800/50 dark:bg-slate-900 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      title="Limpar filtro"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentTransactions.length === 0 ? (
                    <div className="py-8 text-center space-y-3">
                      <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">
                        Nenhum lançamento recente registrado neste filtro.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('Receitas (Lançar Ganhos)')}
                          className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Lançar Receita
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('Despesas (Lançar Gastos)')}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Lançar Despesa
                        </button>
                      </div>
                    </div>
                  ) : (
                    recentTransactions.map((item, idx) => {
                      const isIncome = item.type === 'receita';
                      return (
                        <div key={idx} className="flex items-center justify-between py-3">
                          <div className="flex items-center gap-3">
                            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isIncome ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400' : 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                            }`}>
                              <span className="text-base font-bold">{isIncome ? '＋' : '－'}</span>
                            </div>
                            <div>
                              <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">{item.description}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.category} · {item.paymentType}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`text-xs sm:text-sm font-bold font-mono tabular-nums ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                              {isIncome ? '+' : '-'} R$ {item.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                              {item.date ? (item.date.includes('/') ? item.date : item.date.split('-').reverse().join('/')) : '-'}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: INVESTIMENTOS */}
          {activeTab === 'INVESTIMENTOS' && (
            <motion.div
              key="INVESTIMENTOS"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-6"
            >
              {/* Hairline Section Header */}
              <div className="relative my-3 flex items-center justify-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                <span className="absolute bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  Gráficos de Investimento
                </span>
              </div>

              {/* 5-Year Investment Charts Section */}
              <div className="space-y-6">
                <h3 className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  Investimentos: Visão Geral dos Últimos 5 Anos ({fiveYears[0]} - {fiveYears[fiveYears.length - 1]})
                </h3>

                <div className="grid gap-6 lg:grid-cols-3 min-w-0">
                  {/* Chart 1: Total Investments (Last 5 Years) */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                    <div className="border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Wallet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        Total por Ano
                      </h4>
                    </div>
                    <Investment5YearTotalChart data={investment5YearTotals} />
                  </div>

                  {/* Chart 2: Types of Investments (Last 5 Years) */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                    <div className="border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        Tipos de Investimentos
                      </h4>
                    </div>
                    <Investment5YearStackedChart
                      data={investment5YearTypesData}
                      categories={allInvestmentTypes}
                      colorMap={TYPE_COLOR_MAP}
                    />
                  </div>

                  {/* Chart 3: Status of Investments (Last 5 Years) */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                    <div className="border-b border-slate-100 pb-3 mb-4 dark:border-slate-800">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Tag className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        Status dos Investimentos
                      </h4>
                    </div>
                    <Investment5YearStackedChart
                      data={investment5YearStatusesData}
                      categories={allInvestmentStatuses}
                      colorMap={STATUS_COLOR_MAP}
                    />
                  </div>
                </div>
              </div>

              {/* Monthly Investment Filter & Charts Section */}
              <div className="space-y-6 pt-2">
                {/* Month / Year Filter Bar */}
                <div className="flex flex-wrap items-center justify-between bg-slate-100/70 p-4 rounded-xl dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm gap-3">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm">
                    <Filter className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    Filtro Mensal de Investimentos ({MONTH_NAMES[investmentMonth]}/{investmentYear})
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-600 dark:text-slate-300 font-semibold text-xs">Mês:</span>
                      <select
                        value={investmentMonth}
                        onChange={(e) => setInvestmentMonth(parseInt(e.target.value, 10))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white text-xs"
                      >
                        {MONTH_NAMES.map((mName, idx) => (
                          <option key={idx} value={idx}>{mName}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-600 dark:text-slate-300 font-semibold text-xs">Ano:</span>
                      <select
                        value={investmentYear}
                        onChange={(e) => setInvestmentYear(parseInt(e.target.value, 10))}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white text-xs"
                      >
                        {[...fiveYears].reverse().map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setInvestmentMonth(new Date().getMonth());
                        setInvestmentYear(new Date().getFullYear());
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 hover:border-red-300 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 transition-colors dark:border-slate-700 dark:bg-slate-950 dark:hover:bg-red-950/30 dark:hover:text-red-400 cursor-pointer"
                      title="Limpar filtros (voltar ao mês/ano atual)"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Monthly Investment Charts Grid */}
                <div className="grid gap-6 md:grid-cols-2 min-w-0">
                  {/* Chart 4: Monthly Investments by Type */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                    <div className="border-b border-slate-100 pb-3 mb-4 dark:border-slate-800 flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        Tipos de Investimento ({MONTH_NAMES[investmentMonth]}/{investmentYear})
                      </h4>
                      <span className="text-xs font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        R$ {monthlyInvestmentTypesData.totalVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <InvestmentMonthlyDonutChart
                      data={monthlyInvestmentTypesData.list}
                      totalValue={monthlyInvestmentTypesData.totalVal}
                      emptyLabel="Sem dados neste mês"
                    />
                  </div>

                  {/* Chart 5: Monthly Investments by Status */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 min-w-0 max-w-full overflow-hidden">
                    <div className="border-b border-slate-100 pb-3 mb-4 dark:border-slate-800 flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <Tag className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        Status dos Investimentos ({MONTH_NAMES[investmentMonth]}/{investmentYear})
                      </h4>
                      <span className="text-xs font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        R$ {monthlyInvestmentStatusesData.totalVal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <InvestmentMonthlyDonutChart
                      data={monthlyInvestmentStatusesData.list}
                      totalValue={monthlyInvestmentStatusesData.totalVal}
                      emptyLabel="Sem dados neste mês"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

