/* Cálculos financeiros partilhados (dashboard, análise, gamificação).
   Tudo em funções puras para ser fácil de testar e reutilizar. */
import { isInMonth } from "./dates";

const sum = (list) => list.reduce((s, t) => s + t.amount, 0);

/** Arredonda a cêntimos (evita 0.1 + 0.2 = 0.30000000000000004 a acumular). */
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const totals = (transactions) => {
  let income = 0, expenses = 0, incomeCount = 0, expenseCount = 0;
  for (const t of transactions) {
    if (t.type === "income") { income += t.amount; incomeCount++; }
    else if (t.type === "expense") { expenses += t.amount; expenseCount++; }
  }
  income = round2(income);
  expenses = round2(expenses);
  return { income, expenses, balance: round2(income - expenses), incomeCount, expenseCount };
};

/** Taxa de poupança (0–1, pode ser negativa). null se não houve receitas. */
export const savingsRate = ({ income, expenses }) =>
  income > 0 ? (income - expenses) / income : null;

export const monthTransactions = (transactions, month, year) =>
  transactions.filter(t => isInMonth(t.date, { month, year }));

export const groupByMonth = (transactions) => {
  const map = new Map();
  for (const t of transactions) {
    const d = new Date(t.date);
    const key = d.getFullYear() * 12 + d.getMonth(); // índice absoluto do mês: ordena e deteta buracos
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(t);
  }
  return map;
};

export const sumExpensesByCategory = (transactions) => {
  const out = new Map();
  for (const t of transactions) {
    if (t.type !== "expense" || t.categoryId == null) continue;
    out.set(t.categoryId, (out.get(t.categoryId) || 0) + t.amount);
  }
  return out;
};

export const isExpenseCategory = (c) => !c.type || c.type === "expense" || c.type === "both";

/** Situação do período: mês atual, passado ou futuro, e quantos dias já decorreram. */
export const periodProgress = ({ month, year }, now = new Date()) => {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cmp = (year - now.getFullYear()) * 12 + (month - now.getMonth());
  const status = cmp === 0 ? "current" : cmp < 0 ? "past" : "future";
  const daysPassed = status === "current" ? now.getDate() : status === "past" ? daysInMonth : 0;
  return {
    status,
    daysInMonth,
    daysPassed,
    // dias que ainda se podem gastar, incluindo hoje
    daysLeftIncludingToday: status === "current" ? daysInMonth - now.getDate() + 1 : status === "future" ? daysInMonth : 0,
    daysLeftAfterToday: daysInMonth - daysPassed,
  };
};

const median = (values) => {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/**
 * Projeção de despesas até ao fim do mês.
 * Despesas pontuais grandes (renda, seguro anual...) não se repetem todos os dias,
 * por isso não entram na média diária: uma despesa conta como pontual quando vale
 * mais do que 3× a mediana das despesas do mês (só com 4+ despesas para ter base).
 */
export const projectMonthExpenses = (monthTx, selectedDate, now = new Date()) => {
  const { daysPassed, daysLeftAfterToday, status } = periodProgress(selectedDate, now);
  const expenses = monthTx.filter(t => t.type === "expense");
  const spent = round2(sum(expenses));

  if (status !== "current" || daysPassed === 0) {
    return { spent, projected: spent, dailyAverage: daysPassed ? spent / daysPassed : 0, oneOff: 0 };
  }

  const amounts = expenses.map(t => t.amount);
  const threshold = amounts.length >= 4 ? median(amounts) * 3 : Infinity;
  const oneOff = round2(sum(expenses.filter(t => t.amount > threshold)));
  const variable = spent - oneOff;
  const dailyAverage = variable / daysPassed;

  return {
    spent,
    oneOff,
    dailyAverage,
    projected: round2(spent + dailyAverage * daysLeftAfterToday),
  };
};
