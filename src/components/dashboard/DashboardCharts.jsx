import { useMemo } from "react";
import { Bar, Doughnut } from "../charts/Charts";
import { useCurrency } from "../../contexts/CurrencyContext";
import { MONTH_NAMES_SHORT, shiftMonth } from "../../lib/dates";
import { totals, monthTransactions, periodProgress } from "../../lib/finance";

const UNCATEGORIZED = { id: "none", name: "Sem categoria", icon: "📁", color: "#C4B5A4" };

/* ── Para onde foi o dinheiro: doughnut + legenda com percentagens ── */
const SpendingBreakdown = ({ monthTx, categories }) => {
  const { formatCurrency } = useCurrency();

  const slices = useMemo(() => {
    const byId = new Map(categories.map(c => [c.id, c]));
    const sums = new Map();
    for (const t of monthTx) {
      if (t.type !== "expense") continue;
      const cat = byId.get(t.categoryId) || UNCATEGORIZED;
      sums.set(cat, (sums.get(cat) || 0) + t.amount);
    }
    return [...sums.entries()]
      .map(([cat, amount]) => ({ ...cat, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTx, categories]);

  const total = slices.reduce((s, c) => s + c.amount, 0);
  if (total === 0) return null;

  const data = {
    labels: slices.map(s => s.name),
    datasets: [{
      data: slices.map(s => s.amount),
      backgroundColor: slices.map(s => s.color),
      borderColor: "#FFFFFF",
      borderWidth: 3,
      hoverOffset: 8,
    }],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "68%",
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => ` ${formatCurrency(ctx.parsed, { decimals: 2 })} (${((ctx.parsed / total) * 100).toFixed(0)}%)`,
        },
      },
    },
  };

  return (
    <div className="card chart-card">
      <h3 className="chart-card-title">Para onde foi o dinheiro</h3>
      <div className="breakdown-layout">
        <div className="breakdown-donut">
          <Doughnut data={data} options={options} />
          <div className="breakdown-center">
            <span className="breakdown-center-label">Gasto</span>
            <span className="breakdown-center-value">{formatCurrency(total, { decimals: 0 })}</span>
          </div>
        </div>
        <ul className="breakdown-legend">
          {slices.map(s => {
            const pct = (s.amount / total) * 100;
            return (
              <li key={s.id}>
                <span className="breakdown-icon" style={{ background: `${s.color}22` }}>{s.icon}</span>
                <div className="breakdown-info">
                  <div className="breakdown-row">
                    <span className="breakdown-name">{s.name}</span>
                    <span className="breakdown-amount">{formatCurrency(s.amount, { decimals: 0 })}</span>
                  </div>
                  <div className="breakdown-bar">
                    <div style={{ width: `${pct}%`, background: s.color }} />
                  </div>
                </div>
                <span className="breakdown-pct">{pct.toFixed(0)}%</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

/* ── Gastos por dia do mês, com a média como linha tracejada ── */
const DailySpending = ({ monthTx, selectedDate }) => {
  const { formatCurrency } = useCurrency();
  const { daysInMonth, daysPassed, status } = periodProgress(selectedDate);
  const today = status === "current" ? daysPassed : null;

  const daily = useMemo(() => {
    const arr = Array(daysInMonth).fill(0);
    for (const t of monthTx) if (t.type === "expense") arr[new Date(t.date).getDate() - 1] += t.amount;
    return arr;
  }, [monthTx, daysInMonth]);

  const spent = daily.reduce((s, v) => s + v, 0);
  if (spent === 0) return null;

  const avg = daysPassed > 0 ? spent / daysPassed : 0;
  const maxDay = daily.indexOf(Math.max(...daily));
  const noSpendDays = daily.slice(0, daysPassed).filter(v => v === 0).length;

  const data = {
    labels: daily.map((_, i) => i + 1),
    datasets: [
      {
        type: "bar",
        label: "Gasto",
        data: daily,
        backgroundColor: daily.map((_, i) =>
          i + 1 === today ? "var(--burgundy-700)" : i === maxDay ? "var(--burgundy-500)" : "var(--burgundy-300)"),
        borderRadius: 4,
        maxBarThickness: 14,
        order: 2,
      },
      {
        type: "line",
        label: "Média diária",
        data: daily.map(() => avg),
        borderColor: "var(--warning)",
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 0,
        order: 1,
      },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: items => `Dia ${items[0].label}`,
          label: ctx => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y, { decimals: 2 })}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 }, maxTicksLimit: 16 } },
      y: { grid: { color: "var(--beige-200)" }, ticks: { font: { size: 10 }, callback: v => formatCurrency(v, { decimals: 0 }) } },
    },
  };

  return (
    <div className="card chart-card">
      <h3 className="chart-card-title">Gastos por dia</h3>
      <div className="chart-chips">
        <span className="chart-chip">Média <strong>{formatCurrency(avg, { decimals: 0 })}</strong>/dia</span>
        <span className="chart-chip">Dia mais caro <strong>{maxDay + 1}</strong> · {formatCurrency(daily[maxDay], { decimals: 0 })}</span>
        <span className="chart-chip chart-chip-good">🌿 <strong>{noSpendDays}</strong> {noSpendDays === 1 ? "dia" : "dias"} sem gastar</span>
      </div>
      <div style={{ height: 190 }}><Bar data={data} options={options} /></div>
    </div>
  );
};

/* ── Tendência: receitas vs despesas dos últimos 6 meses ── */
const SixMonthTrend = ({ transactions, selectedDate }) => {
  const { formatCurrency } = useCurrency();

  const months = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const p = shiftMonth(selectedDate, i - 5);
    return { ...p, ...totals(monthTransactions(transactions, p.month, p.year)) };
  }), [transactions, selectedDate]);

  if (months.every(m => m.income === 0 && m.expenses === 0)) return null;

  // Mês atual ainda a meio: compara com os mesmos dias do mês anterior (1..hoje)
  const { status, daysPassed } = periodProgress(selectedDate);
  const current = months[5], previous = months[4];
  const prevExpenses = status === "current"
    ? totals(monthTransactions(transactions, previous.month, previous.year)
        .filter(t => new Date(t.date).getDate() <= daysPassed)).expenses
    : previous.expenses;
  const delta = prevExpenses > 0 ? ((current.expenses - prevExpenses) / prevExpenses) * 100 : null;

  const data = {
    labels: months.map(m => `${MONTH_NAMES_SHORT[m.month]}${m.month === 0 ? ` ${String(m.year).slice(2)}` : ""}`),
    datasets: [
      { type: "bar", label: "Receitas", data: months.map(m => m.income), backgroundColor: "rgba(107,155,107,0.75)", borderRadius: 5, maxBarThickness: 22, order: 2 },
      { type: "bar", label: "Despesas", data: months.map(m => m.expenses), backgroundColor: "rgba(196,107,107,0.75)", borderRadius: 5, maxBarThickness: 22, order: 2 },
      {
        type: "line", label: "Saldo", data: months.map(m => m.balance),
        borderColor: "var(--burgundy-800)", backgroundColor: "var(--burgundy-800)",
        borderWidth: 2, tension: 0.35, pointRadius: 3, order: 1,
      },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { position: "top", align: "end", labels: { boxWidth: 8, font: { size: 11 } } },
      tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y, { decimals: 0 })}` } },
    },
    scales: {
      x: { grid: { display: false } },
      y: { grid: { color: "var(--beige-200)" }, ticks: { font: { size: 10 }, callback: v => formatCurrency(v, { decimals: 0 }) } },
    },
  };

  return (
    <div className="card chart-card">
      <h3 className="chart-card-title">Últimos 6 meses</h3>
      {delta !== null && (
        <div className="chart-chips">
          <span className={`chart-chip ${delta <= 0 ? "chart-chip-good" : "chart-chip-bad"}`}>
            Despesas {delta <= 0 ? "↓" : "↑"} <strong>{Math.abs(delta).toFixed(0)}%</strong> vs {MONTH_NAMES_SHORT[previous.month]}{status === "current" ? ` (até dia ${daysPassed})` : ""}
          </span>
        </div>
      )}
      <div style={{ height: 210 }}><Bar data={data} options={options} /></div>
    </div>
  );
};

const DashboardCharts = ({ monthTx, transactions, categories, selectedDate }) => (
  <div className="dashboard-charts">
    <SpendingBreakdown monthTx={monthTx} categories={categories} />
    <DailySpending monthTx={monthTx} selectedDate={selectedDate} />
    <SixMonthTrend transactions={transactions} selectedDate={selectedDate} />
  </div>
);

export default DashboardCharts;
