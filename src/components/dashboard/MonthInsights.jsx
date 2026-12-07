import { useMemo } from "react";
import { useCurrency } from "../../contexts/CurrencyContext";
import { totals, periodProgress, projectMonthExpenses } from "../../lib/finance";

const MonthInsights = ({ transactions, selectedDate }) => {
    const { formatCurrency } = useCurrency();

    const { progress, income, expenses, projection, topExpenses } = useMemo(() => {
      const { income, expenses } = totals(transactions);
      return {
        progress: periodProgress(selectedDate),
        income,
        expenses,
        projection: projectMonthExpenses(transactions, selectedDate),
        topExpenses: transactions
          .filter(t => t.type === "expense")
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 5),
      };
    }, [transactions, selectedDate]);

    const isCurrentMonth = progress.status === "current";
    const daysRemaining = progress.daysLeftAfterToday;
    const monthProgress = (progress.daysPassed / progress.daysInMonth) * 100;
    const dailyAverage = projection.dailyAverage;
    const projectedExpenses = projection.projected;

    // Quanto ainda se pode gastar por dia (hoje incluído) sem fechar o mês no negativo
    const remainingBudget = income - expenses;
    const dailyBudget = progress.daysLeftIncludingToday > 0
      ? remainingBudget / progress.daysLeftIncludingToday
      : remainingBudget;

    return (
      <div className="insights-container">
        {/* Widgets do mês */}
        {isCurrentMonth && (
          <div className="widgets-grid">
            <div className="widget-card">
              <div className="widget-content">
                <div className="widget-label">Dias Restantes</div>
                <div className="widget-value">{daysRemaining}</div>
                <div className="widget-detail">{monthProgress.toFixed(0)}% do mês</div>
              </div>
            </div>
  
            <div className="widget-card">
              <div className="widget-content">
                <div className="widget-label">Média Diária</div>
                <div className="widget-value">{formatCurrency(dailyAverage, { decimals: 2 })}</div>
                <div className="widget-detail">Gasto por dia{projection.oneOff > 0 ? " (sem pontuais)" : ""}</div>
              </div>
            </div>
  
            <div className="widget-card">
              <div className="widget-content">
                <div className="widget-label">Orçamento/Dia</div>
                <div className="widget-value" style={{ 
                  color: dailyBudget < 0 ? 'var(--error)' : 'var(--success)' 
                }}>
                  {formatCurrency(dailyBudget, { decimals: 2 })}
                </div>
                <div className="widget-detail">Disponível por dia (inclui hoje)</div>
              </div>
            </div>
  
            <div className="widget-card">
              <div className="widget-content">
                <div className="widget-label">Projeção</div>
                <div className="widget-value">{formatCurrency(projectedExpenses, { decimals: 2 })}</div>
                <div className="widget-detail">Gasto estimado total</div>
              </div>
            </div>
          </div>
        )}
  
        {/* Top 5 maiores despesas */}
        {topExpenses.length > 0 && (
          <div className="card" style={{ marginTop: '24px' }}>
            <h3 className="section-title" style={{ marginBottom: '20px' }}>
              Maiores Despesas
            </h3>
            <div className="top-expenses-list">
              {topExpenses.map((transaction, index) => (
                <div key={transaction.id} className="top-expense-item">
                  <div className="expense-rank">#{index + 1}</div>
                  <div className="expense-info">
                    <div className="expense-description">{transaction.description}</div>
                    <div className="expense-date">
                      {new Date(transaction.date).toLocaleDateString('pt-PT', { 
                        day: 'numeric', 
                        month: 'short' 
                      })}
                    </div>
                  </div>
                  <div className="expense-amount">{formatCurrency(transaction.amount, { decimals: 2 })}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };
  
  export default MonthInsights;