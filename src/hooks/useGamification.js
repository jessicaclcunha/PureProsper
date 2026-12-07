import { useMemo } from "react";
import { shiftMonth } from "../lib/dates";
import {
  totals, groupByMonth, monthTransactions, sumExpensesByCategory, isExpenseCategory,
} from "../lib/finance";

export const ACHIEVEMENTS = [
  { id:"first_transaction", icon:"🌱", title:"Primeiro Passo",        description:"Registou a primeira transação",               check:(tx)=>tx.length>=1 },
  { id:"ten_transactions",  icon:"📊", title:"Em Ritmo",              description:"10 transações registadas",                    check:(tx)=>tx.length>=10 },
  { id:"fifty_transactions",icon:"🏃", title:"Consistente",           description:"50 transações registadas",                    check:(tx)=>tx.length>=50 },
  { id:"first_positive_month",icon:"✨",title:"Mês Verde",            description:"Primeiro mês com saldo positivo",             check:(tx)=>hasPositiveMonth(tx) },
  { id:"three_positive_months",icon:"🌿",title:"Tendência Positiva",  description:"3 meses consecutivos positivos",              check:(tx)=>countConsecutivePositiveMonths(tx)>=3 },
  { id:"saved_500",         icon:"💰", title:"Poupador",              description:"Poupou 500€ num mês",                         check:(tx)=>hasMonthlySaving(tx,500) },
  { id:"saved_1000",        icon:"💎", title:"Milhar",                description:"Poupou 1000€ num mês",                        check:(tx)=>hasMonthlySaving(tx,1000) },
  { id:"first_goal",        icon:"🎯", title:"Com Objetivos",         description:"Criou a primeira meta de poupança",           check:(_,__,g)=>g.length>=1 },
  { id:"goal_completed",    icon:"🏆", title:"Meta Atingida",         description:"Completou uma meta de poupança",              check:(_,__,g)=>g.some(x=>x.saved>=x.target) },
  { id:"goal_exceeded",     icon:"🚀", title:"Além da Meta",          description:"Poupou mais do que o objetivo numa meta",     check:(_,__,g)=>g.some(x=>x.saved>x.target) },
  { id:"budget_master",     icon:"🎖️",title:"Dentro do Orçamento",   description:"Ficou abaixo do orçamento em todas as categorias", check:(tx,cats)=>withinBudgetAllCategories(tx,cats) },
  { id:"streak_7",          icon:"🔥", title:"Semana de Fogo",        description:"7 dias consecutivos a registar",              check:(tx)=>calculateStreak(tx)>=7 },
  { id:"streak_30",         icon:"⚡", title:"Mês Imparável",         description:"30 dias consecutivos a registar",             check:(tx)=>calculateStreak(tx)>=30 },
  { id:"diversified",       icon:"🗂️",title:"Organizado",            description:"Usou 5 categorias diferentes num mês",        check:(tx)=>hasUsedCategoriesInMonth(tx,5) },
  { id:"savings_rate_30",   icon:"📈", title:"Taxa de Elite",         description:"Taxa de poupança acima de 30% num mês",       check:(tx)=>hasSavingsRate(tx,0.30) },
];

export const generateChallenges = (transactions, categories, selectedDate, symbol = "€") => {
  const { month, year } = selectedDate;
  const monthTx = monthTransactions(transactions, month, year);
  const prev = shiftMonth(selectedDate, -1);
  const prevTx = monthTransactions(transactions, prev.month, prev.year);
  const { income, expenses } = totals(monthTx);

  const challenges = [];

  // 2. Poupança 20%
  const savingsTarget = income>0 ? Math.round(income*0.2) : 200;
  challenges.push({
    id:"save_20pct", icon:"💰", title:"Regra dos 20%",
    description:`Poupa pelo menos ${savingsTarget}${symbol} este mês`,
    target:savingsTarget, current:Math.max(0,income-expenses), unit:symbol, type:"progress",
  });

  // 3. Reduzir categoria top
  const topCatId = getTopExpenseCategory(monthTx);
  const topCat = categories.find(c=>c.id===topCatId);
  if (topCat && prevTx.length>0) {
    const prevSpent = prevTx.filter(t=>t.type==="expense"&&t.categoryId===topCatId).reduce((s,t)=>s+t.amount,0);
    const currSpent = monthTx.filter(t=>t.type==="expense"&&t.categoryId===topCatId).reduce((s,t)=>s+t.amount,0);
    const target = Math.round(prevSpent*0.9);
    if (prevSpent>0) challenges.push({
      id:`reduce_${topCatId}`, icon:topCat.icon, title:`Reduzir ${topCat.name}`,
      description:`Gasta menos de ${target}${symbol} (−10% vs mês anterior)`,
      target, current:target-currSpent, currentRaw:currSpent, prevRaw:prevSpent,
      unit:symbol, type:"reduce", color:topCat.color,
    });
  }

  // 4. Saldo positivo
  challenges.push({
    id:"positive_balance", icon:"📈", title:"Fechar no Verde",
    description:"Terminar o mês com saldo positivo",
    target:1, current:income>expenses?1:0, unit:"", type:"boolean",
  });

  return challenges;
};

/* ── Score (0-100) — troca consistência por taxa de poupança histórica ── */
export const calculateScore = (transactions, categories, selectedDate) => {
  const { month, year } = selectedDate;
  const monthTx = monthTransactions(transactions, month, year);
  if (monthTx.length===0) return { score:0, breakdown:[] };

  const { income, balance } = totals(monthTx);

  const breakdown = [];

  // 1. Saldo positivo (30 pts)
  const balanceScore = income>0 ? Math.min(30,Math.round((balance/income)*60)) : 0;
  breakdown.push({ label:"Saldo positivo", score:Math.max(0,balanceScore), max:30, icon:"💚" });

  // 2. Taxa de poupança este mês (25 pts) — meta 20%
  const savingsRate = income>0 ? balance/income : 0;
  const savingsScore = Math.min(25,Math.round(savingsRate*125));
  breakdown.push({ label:"Taxa de poupança", score:Math.max(0,savingsScore), max:25, icon:"💰" });

  // 3. Orçamentos respeitados (25 pts)
  const budgetCats = categories.filter(c=>isExpenseCategory(c)&&c.budget>0);
  let budgetScore = 25;
  if (budgetCats.length>0) {
    const spentByCat = sumExpensesByCategory(monthTx);
    const exceeded = budgetCats.filter(cat=>(spentByCat.get(cat.id)||0)>cat.budget).length;
    budgetScore = Math.round(25*(1-exceeded/budgetCats.length));
  }
  breakdown.push({ label:"Orçamentos respeitados", score:budgetScore, max:25, icon:"🎯" });

  // 4. Taxa de poupança histórica (20 pts) — média dos últimos 3 meses
  const historicalScore = getHistoricalSavingsScore(transactions, month, year);
  breakdown.push({ label:"Poupança histórica", score:historicalScore, max:20, icon:"📈" });

  const total = breakdown.reduce((s,b)=>s+b.score,0);
  return { score:Math.min(100,total), breakdown };
};

export const calculateStreak = (transactions) => {
  if (transactions.length===0) return 0;
  const days = new Set(transactions.map(t=>{
    const d=new Date(t.date); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }));
  let streak=0;
  const today=new Date();
  for (let i=0;i<365;i++) {
    const d=new Date(today); d.setDate(d.getDate()-i);
    const key=`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (days.has(key)) streak++;
    else if (i>0) break;
  }
  return streak;
};

const useGamification = (transactions, categories, goals, selectedDate, symbol = "€") => {
  const { month, year } = selectedDate;
  return useMemo(()=>{
    const period = { month, year };
    const streak = calculateStreak(transactions);
    const achievements = ACHIEVEMENTS.map(a=>({
      ...a,
      description: a.description.replaceAll("€", symbol),
      unlocked: a.check(transactions,categories,goals),
    }));
    const { score, breakdown } = calculateScore(transactions,categories,period);
    const challenges = generateChallenges(transactions,categories,period,symbol);
    return { streak, achievements, score, breakdown, challenges };
  }, [transactions, categories, goals, month, year, symbol]);
};

export default useGamification;

/* ── Helpers ── */
const monthlyTotals = (tx) => [...groupByMonth(tx).entries()]
  .sort((a, b) => a[0] - b[0])
  .map(([key, list]) => ({ key, ...totals(list), list }));

function hasPositiveMonth(tx) {
  return monthlyTotals(tx).some(m => m.balance > 0);
}
/** Maior sequência de meses SEGUIDOS (sem buracos no calendário) com saldo positivo. */
function countConsecutivePositiveMonths(tx) {
  let max = 0, cur = 0, prevKey = null;
  for (const m of monthlyTotals(tx)) {
    if (m.balance > 0) {
      cur = prevKey !== null && m.key === prevKey + 1 && cur > 0 ? cur + 1 : 1;
      max = Math.max(max, cur);
    } else {
      cur = 0;
    }
    prevKey = m.key;
  }
  return max;
}
function hasMonthlySaving(tx, amount) {
  return monthlyTotals(tx).some(m => m.balance >= amount);
}
function hasSavingsRate(tx, rate) {
  return monthlyTotals(tx).some(m => m.income > 0 && m.balance / m.income >= rate);
}
/** Um mês (já terminado) com despesas em que todas as categorias com orçamento ficaram dentro do limite. */
function withinBudgetAllCategories(tx, cats) {
  const budgetCats = cats.filter(c => c.budget > 0 && isExpenseCategory(c));
  if (budgetCats.length === 0) return false;
  const now = new Date();
  const currentKey = now.getFullYear() * 12 + now.getMonth();
  return monthlyTotals(tx).some(m => {
    if (m.key >= currentKey || m.expenseCount === 0) return false;
    const spent = sumExpensesByCategory(m.list);
    return budgetCats.every(cat => (spent.get(cat.id) || 0) <= cat.budget);
  });
}
function hasUsedCategoriesInMonth(tx, n) {
  return monthlyTotals(tx).some(m =>
    new Set(m.list.filter(t => t.categoryId != null).map(t => t.categoryId)).size >= n
  );
}
function getTopExpenseCategory(tx) {
  let topId = null, topAmount = 0;
  for (const [id, amount] of sumExpensesByCategory(tx)) {
    if (amount > topAmount) { topId = id; topAmount = amount; }
  }
  return topId; // mantém o tipo original do id (número), para comparar com categories
}
function getHistoricalSavingsScore(transactions, currentMonth, currentYear) {
  // Média ponderada da taxa de poupança dos últimos 3 meses (excluindo o atual)
  let income = 0, balance = 0;
  for (let i = 1; i <= 3; i++) {
    const { month, year } = shiftMonth({ month: currentMonth, year: currentYear }, -i);
    const t = totals(monthTransactions(transactions, month, year));
    income += t.income;
    balance += t.balance;
  }
  if (income <= 0) return 0;
  return Math.min(20, Math.max(0, Math.round((balance / income) * 100)));
}
