import { useMemo } from "react";
import AnimatedCounter from "../common/AnimatedCounter";
import { totals } from "../../lib/finance";

const Dashboard = ({ transactions }) => {
  const { income, expenses, balance, incomeCount, expenseCount } = useMemo(
    () => totals(transactions),
    [transactions]
  );


  return (
    <div className="dashboard-container">
      <div
        className="balance-card-main"
        style={{
          background: balance >= 0
            ? 'linear-gradient(135deg, rgba(107, 155, 107, 0.15) 0%, white 100%)'
            : 'linear-gradient(135deg, var(--burgundy-100) 0%, white 100%)',
          borderColor: balance >= 0 ? 'rgba(107, 155, 107, 0.3)' : 'var(--burgundy-200)'
        }}
      >
        <div className="balance-header">
          <div className="balance-info">
            <div
              className="balance-label-main"
              style={{ color: balance >= 0 ? 'var(--success)' : 'var(--burgundy-700)' }}
            >
              Saldo do Mês
            </div>
            <div className={`balance-amount-main ${balance >= 0 ? 'positive' : 'negative'}`}>
              <AnimatedCounter value={balance} showSign decimals={2} />
            </div>
          </div>
        </div>
      </div>

      <div className="stats-compact">
        <div className="stat-compact income">
          <div className="stat-compact-header">
            <span className="stat-compact-label">Receitas</span>
          </div>
          <div className="stat-compact-value positive">
            <AnimatedCounter value={income} showSign decimals={2} />
          </div>
          <div className="stat-compact-detail">
            {incomeCount} entradas
          </div>
        </div>

        <div className="stat-compact expense">
          <div className="stat-compact-header">
            <span className="stat-compact-label">Despesas</span>
          </div>
          <div className="stat-compact-value negative">
            <AnimatedCounter value={-expenses} showSign decimals={2} />
          </div>
          <div className="stat-compact-detail">
            {expenseCount} saídas
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;