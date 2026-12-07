import { useState, useMemo } from "react";
import TransactionForm from "./TransactionForm";
import SwipeableItem from "./SwipeableItem";
import { useCategories } from "../../contexts/CategoriesContext";
import { useCurrency } from "../../contexts/CurrencyContext";
import { MONTH_NAMES } from "../../lib/dates";

const TransactionList = ({ transactions, onAddTransaction, onDeleteTransaction, onEditTransaction }) => {
  const { categories } = useCategories();
  const { formatCurrency } = useCurrency();
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [editingId, setEditingId] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const monthGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = transactions.filter(t =>
      (filter === "all" || t.type === filter) &&
      (!term || t.description.toLowerCase().includes(term))
    );

    const sortFn = {
      date: (a, b) => b.date - a.date,
      amount: (a, b) => b.amount - a.amount,
      description: (a, b) => a.description.localeCompare(b.description, "pt"),
    }[sortBy];

    // Agrupar por mês/ano — mais recente primeiro
    const groups = new Map();
    filtered.forEach(t => {
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, "0")}`;
      if (!groups.has(key)) groups.set(key, { key, year: d.getFullYear(), month: d.getMonth(), transactions: [] });
      groups.get(key).transactions.push(t);
    });

    return [...groups.values()]
      .sort((a, b) => b.key.localeCompare(a.key))
      .map(g => ({ ...g, transactions: g.transactions.sort(sortFn) }));
  }, [transactions, filter, searchTerm, sortBy]);

  const categoriesById = useMemo(
    () => new Map(categories.map(c => [c.id, c])),
    [categories]
  );

  const getCategoryInfo = (categoryId) =>
    categoriesById.get(categoryId) || {
      name: "Sem categoria", icon: "📁", color: "var(--beige-700)",
    };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Hoje";
    if (date.toDateString() === yesterday.toDateString()) return "Ontem";
    return date.toLocaleDateString("pt-PT", { day: "numeric", month: "short" });
  };

  const editingTransaction = transactions.find(t => t.id === editingId);

  return (
    <section className="section">
      <div className="section-header">
        <h2 className="section-title">Transações</h2>
        <button onClick={() => setIsFormOpen(true)} className="btn btn-primary">
          + Nova Transação
        </button>
      </div>

      <div className="view-mode-toggle" style={{ marginBottom: "16px" }}>
        {["all", "income", "expense"].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={filter === f ? "view-btn active" : "view-btn"}>
            {f === "all" ? "Todas" : f === "income" ? "Receitas" : "Despesas"}
          </button>
        ))}
      </div>

      <div className="transaction-controls">
        <input type="text" placeholder="🔍 Pesquisar transações..."
          value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
          className="search-input" />
        <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="form-select">
          <option value="date">Ordenar por data</option>
          <option value="amount">Ordenar por valor</option>
          <option value="description">Ordenar por nome</option>
        </select>
      </div>

      <TransactionForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onAddTransaction={t => { onAddTransaction(t); setIsFormOpen(false); }}
      />

      {monthGroups.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <div className="empty-title">Nenhuma transação</div>
          <div className="empty-description">
            {searchTerm ? "Nenhuma transação encontrada com esse termo"
              : filter === "all" ? "Adicione a sua primeira transação acima"
              : "Tente alterar o filtro"}
          </div>
        </div>
      ) : (
        monthGroups.map(group => (
          <div key={group.key} style={{ marginBottom: "28px" }}>
            <div style={{
              display: "flex", alignItems: "baseline", gap: "8px",
              marginBottom: "12px", paddingBottom: "6px",
              borderBottom: "1px solid var(--beige-300)",
            }}>
              <h3 style={{
                fontFamily: "var(--font-serif)", fontSize: "17px",
                fontWeight: 600, color: "var(--burgundy-800)", margin: 0,
              }}>
                {MONTH_NAMES[group.month]} {group.year}
              </h3>
              <span style={{ fontSize: "12px", color: "var(--beige-600)" }}>
                {group.transactions.length} transaç{group.transactions.length === 1 ? "ão" : "ões"}
              </span>
            </div>

            <div className="transaction-list">
              {group.transactions.map(transaction => {
                const category = transaction.categoryId
                  ? getCategoryInfo(transaction.categoryId) : null;

                return (
                  <SwipeableItem key={transaction.id}
                    confirmMessage="Eliminar esta transação?"
                    onRemove={() => onDeleteTransaction(transaction.id)}>
                    {(triggerRemove) => (
                      <div className="transaction-item">
                        <div className="transaction-icon" style={{
                          background: category?.color
                            ? `${category.color}20`
                            : transaction.type === "income"
                            ? "rgba(107, 155, 107, 0.15)"
                            : "rgba(212, 165, 116, 0.15)",
                        }}>
                          {category ? category.icon
                            : transaction.type === "income" ? "💰" : "📁"}
                        </div>

                        <div className="transaction-info">
                          <div className="transaction-description">{transaction.description}</div>
                          <div className="transaction-meta">
                            <span>{formatDate(transaction.date)}</span>
                            {category ? (
                              <><span>•</span><span>{category.name}</span></>
                            ) : transaction.type === "income" && (
                              <><span>•</span><span>Receita</span></>
                            )}
                          </div>
                        </div>

                        <div className="transaction-amount" style={{
                          color: transaction.type === "income" ? "var(--success)" : "var(--warning)",
                        }}>
                          {formatCurrency(
                            transaction.type === "income" ? transaction.amount : -transaction.amount,
                            { decimals: 2, showSign: true }
                          )}
                        </div>

                        <div className="transaction-actions">
                          <button onClick={() => setEditingId(transaction.id)}
                            className="transaction-edit" title="Editar">✎</button>
                          <button onClick={triggerRemove}
                            className="transaction-delete" title="Eliminar">×</button>
                        </div>
                      </div>
                    )}
                  </SwipeableItem>
                );
              })}
            </div>
          </div>
        ))
      )}

      {editingTransaction && (
        <TransactionForm
          isOpen={Boolean(editingId)}
          onClose={() => setEditingId(null)}
          transaction={editingTransaction}
          onSave={updated => { onEditTransaction(editingId, updated); setEditingId(null); }}
        />
      )}
    </section>
  );
};

export default TransactionList;