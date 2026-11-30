import { UserData, AnnualPlanning } from '../types';

/**
 * Renomeia com segurança uma categoria de despesas em todo o estado do usuário,
 * garantindo que APENAS o nome seja alterado e que TODOS os valores orçados
 * dentro da matriz orçamentária (annualPlanning) para todos os anos e meses sejam
 * rigorosamente preservados intactos, sem nenhuma alteração nos valores.
 *
 * Também atualiza de forma consistente:
 * - expenseCategories
 * - expenses (lançamentos de despesas)
 * - actionPlans (planos de ação / centro de custo)
 * - shoppingList (lista de compras)
 */
export function renameExpenseCategoryInUserData(
  userData: UserData,
  oldCategory: string,
  newCategory: string
): Partial<UserData> {
  const trimmedOld = oldCategory.trim();
  const trimmedNew = newCategory.trim();

  if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) {
    return {};
  }

  // 1. Atualizar lista de categorias de despesas
  const currentCategories = userData.expenseCategories || [];
  const updatedCategories = currentCategories.map(cat => 
    cat === trimmedOld ? trimmedNew : cat
  );
  if (!updatedCategories.includes(trimmedNew)) {
    updatedCategories.push(trimmedNew);
  }

  // 2. Atualizar despesas realizadas vinculadas a essa categoria
  const updatedExpenses = (userData.expenses || []).map(exp => 
    exp.category === trimmedOld ? { ...exp, category: trimmedNew } : exp
  );

  // 3. Atualizar matriz orçamentária (annualPlanning)
  // Preserva rigorosamente os valores (budgetedValue) de cada mês e ano!
  const updatedAnnualPlanning: AnnualPlanning[] = (userData.annualPlanning || []).map(plan => {
    const updatedMonthlyBudgets = (plan.monthlyBudgets || []).map(mb => {
      if (!mb.categoryBudgets || mb.categoryBudgets.length === 0) {
        return mb;
      }

      const updatedCategoryBudgets = mb.categoryBudgets.map(cb => {
        if (cb.category === trimmedOld) {
          return {
            ...cb,
            category: trimmedNew
            // budgetedValue permanece estritamente inalterado!
          };
        }
        return cb;
      });

      return {
        ...mb,
        categoryBudgets: updatedCategoryBudgets
      };
    });

    return {
      ...plan,
      monthlyBudgets: updatedMonthlyBudgets
    };
  });

  // 4. Atualizar centros de custo em ações para déficits (se houver)
  const updatedDeficitActions = (userData.deficitActions || []).map(action => 
    action.costCenter === trimmedOld ? { ...action, costCenter: trimmedNew } : action
  );

  // 5. Atualizar categorias em itens da lista de compras
  const updatedShoppingList = (userData.shoppingList || []).map(item => 
    item.category === trimmedOld ? { ...item, category: trimmedNew } : item
  );

  return {
    expenseCategories: updatedCategories,
    expenses: updatedExpenses,
    annualPlanning: updatedAnnualPlanning,
    deficitActions: updatedDeficitActions,
    shoppingList: updatedShoppingList
  };
}

/**
 * Migra os valores no estado local de orçamentos (localBudgets) da categoria antiga para a nova.
 * Chaves no formato `${categoria}__${mês}` (0 a 11).
 */
export function migrateLocalBudgetsCategory(
  currentBudgets: Record<string, string>,
  oldCategory: string,
  newCategory: string
): Record<string, string> {
  const next = { ...currentBudgets };
  for (let m = 0; m < 12; m++) {
    const oldKey = `${oldCategory}__${m}`;
    const newKey = `${newCategory}__${m}`;
    if (oldKey in next) {
      next[newKey] = next[oldKey];
      delete next[oldKey];
    }
  }
  return next;
}

/**
 * Extrai ano e mês (0-11) de datas no formato YYYY-MM-DD ou DD/MM/YYYY.
 */
export function extractYearMonthFromDate(dateStr?: string): { year: number; month: number } | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/');
    if (parts.length === 3) {
      const y = parseInt(parts[2].slice(0, 4), 10);
      const m = parseInt(parts[1], 10) - 1;
      if (Number.isInteger(y) && Number.isInteger(m) && m >= 0 && m <= 11) {
        return { year: y, month: m };
      }
    }
  } else if (trimmed.includes('-')) {
    const parts = trimmed.split('-');
    if (parts.length >= 2) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      if (Number.isInteger(y) && Number.isInteger(m) && m >= 0 && m <= 11) {
        return { year: y, month: m };
      }
    }
  }
  return null;
}

/**
 * Retorna um Set com chaves `${year}-${month}__${category}` para todos os meses que possuem
 * pelo menos um lançamento real em `expenses`.
 */
export function buildCategoryMonthLaunchKeySet(expenses: UserData['expenses'] | undefined): Set<string> {
  const set = new Set<string>();
  for (const exp of expenses || []) {
    if (!exp?.category) continue;
    const ym = extractYearMonthFromDate(exp.date);
    if (ym) {
      set.add(`${ym.year}-${ym.month}__${exp.category}`);
    }
  }
  return set;
}

/**
 * Filtra os orçamentos por categoria de um mês considerando apenas:
 * - categorias ativas cadastradas em `expenseCategories`, OU
 * - categorias já apagadas que possuam lançamentos reais naquele mês/ano (histórico).
 */
export function getEffectiveMonthlyCategoryBudgets(
  year: number,
  month: number,
  categoryBudgets: { category: string; budgetedValue: number }[] | undefined,
  activeExpenseCategories: string[] | undefined,
  launchKeySet: Set<string>
): { category: string; budgetedValue: number }[] {
  if (!Array.isArray(categoryBudgets) || categoryBudgets.length === 0) {
    return [];
  }
  const activeSet = new Set(activeExpenseCategories || []);
  return categoryBudgets.filter(
    cb => activeSet.has(cb.category) || launchKeySet.has(`${year}-${month}__${cb.category}`)
  );
}

/**
 * Calcula o valor orçado efetivo do mês, ignorando categorias apagadas que não tenham
 * lançamentos naquele mês/ano.
 */
export function getEffectiveMonthExpenseBudget(
  year: number,
  month: number,
  mb: { expenseBudget?: number; categoryBudgets?: { category: string; budgetedValue: number }[] } | undefined,
  activeExpenseCategories: string[] | undefined,
  launchKeySet: Set<string>
): number {
  if (!mb) return 0;
  if (Array.isArray(mb.categoryBudgets) && mb.categoryBudgets.length > 0) {
    const effective = getEffectiveMonthlyCategoryBudgets(
      year,
      month,
      mb.categoryBudgets,
      activeExpenseCategories,
      launchKeySet
    );
    return effective.reduce((sum, cb) => sum + (Number(cb.budgetedValue) || 0), 0);
  }
  return Number(mb.expenseBudget || 0);
}

/**
 * Remove uma categoria de despesas do cadastro ativo (`expenseCategories`) para que não
 * apareça em lançamentos atuais e futuros.
 * No planejamento anual (`annualPlanning`), preserva o registro da categoria APENAS nos
 * meses que possuem lançamentos reais dela em `expenses` (mantendo o histórico fiel) e
 * remove nos meses sem lançamentos, recalculando o `expenseBudget` mensal.
 */
export function removeExpenseCategoryFromUserData(
  userData: UserData,
  categoryToRemove: string
): Partial<UserData> {
  const trimmed = categoryToRemove.trim();
  const updatedCategories = (userData.expenseCategories || []).filter(cat => cat !== trimmed);

  if (!trimmed) {
    return { expenseCategories: updatedCategories };
  }

  const launchKeySet = buildCategoryMonthLaunchKeySet(userData.expenses);
  let annualPlanningChanged = false;

  const updatedAnnualPlanning: AnnualPlanning[] = (userData.annualPlanning || []).map(plan => {
    let planChanged = false;
    const updatedMonthlyBudgets = (plan.monthlyBudgets || []).map(mb => {
      if (!mb.categoryBudgets || mb.categoryBudgets.length === 0) {
        return mb;
      }
      const hasLaunchesInThisMonth = launchKeySet.has(`${plan.year}-${mb.month}__${trimmed}`);
      if (hasLaunchesInThisMonth) {
        // Mantém no histórico do mês que possui lançamentos
        return mb;
      }
      const filteredCategoryBudgets = mb.categoryBudgets.filter(cb => cb.category !== trimmed);
      if (filteredCategoryBudgets.length === mb.categoryBudgets.length) {
        return mb;
      }
      planChanged = true;
      annualPlanningChanged = true;
      const nextExpenseBudget = filteredCategoryBudgets.reduce(
        (sum, cb) => sum + (Number(cb.budgetedValue) || 0),
        0
      );
      return {
        ...mb,
        expenseBudget: nextExpenseBudget,
        categoryBudgets: filteredCategoryBudgets,
      };
    });

    return planChanged
      ? { ...plan, monthlyBudgets: updatedMonthlyBudgets }
      : plan;
  });

  return {
    expenseCategories: updatedCategories,
    ...(annualPlanningChanged ? { annualPlanning: updatedAnnualPlanning } : {}),
  };
}


