import { useState, useMemo, lazy, Suspense } from "react";
import Header from "./components/layout/Header";
import LoadingScreen from "./components/common/LoadingScreen";
import MonthPicker from "./components/dashboard/MonthPicker";
import Dashboard from "./components/dashboard/Dashboard";
import BudgetAlerts from "./components/dashboard/BudgetAlerts";
import MonthInsights from "./components/dashboard/MonthInsights";
import TransactionList from "./components/transactions/TransactionList";
import CategoryManager from "./components/categories/CategoryManager";
import Auth from "./components/auth/Auth";
import LocalModeBanner from "./components/layout/LocalModeBanner";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { CategoriesProvider, useCategories } from "./contexts/CategoriesContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";
import useTransactions from "./hooks/useTransactions";
import { currentPeriod, isInMonth } from "./lib/dates";
import { isLocalMode } from "./lib/supabaseClient";

// Vistas pesadas (chart.js, gamificação) só são carregadas quando abertas
const AnalysisView = lazy(() => import("./components/analysis/AnalysisView"));
const DashboardCharts = lazy(() => import("./components/dashboard/DashboardCharts"));
const AnnualView = lazy(() => import("./components/analysis/AnnualView"));
const ExportData = lazy(() => import("./components/analysis/ExportData"));
const SavingsGoals = lazy(() => import("./components/goals/SavingsGoals"));
const Account = lazy(() => import("./components/account/Account"));

const AppRoot = () => (
  <AuthProvider>
    <AuthGate />
  </AuthProvider>
);

const AuthGate = () => {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Auth />;

  return (
    <CategoriesProvider>
      <CurrencyProvider>
        <App />
      </CurrencyProvider>
    </CategoriesProvider>
  );
};

function App() {
  const { user, signOut } = useAuth();
  const { categories } = useCategories();
  const {
    transactions, loading, reload,
    addTransaction, deleteTransaction, updateTransaction,
  } = useTransactions(user.id);

  const [view, setView] = useState("dashboard");
  const [viewMode, setViewMode] = useState("month");
  const [selectedDate, setSelectedDate] = useState(currentPeriod);

  // Preferência guardada em Conta → Preferências
  const showBudgetAlerts = user.user_metadata?.pref_budget_alerts ?? true;

  const monthTransactions = useMemo(
    () => transactions.filter(t => isInMonth(t.date, selectedDate)),
    [transactions, selectedDate]
  );

  if (loading) return <LoadingScreen message="A carregar os teus dados..." />;

  return (
    <div className="app-container">
      {isLocalMode && <LocalModeBanner />}
      <Header view={view} setView={setView} userEmail={user.email} />
      <div className="content-wrapper">
        <Suspense fallback={<div className="loading-inline">A carregar...</div>}>
          {view === "dashboard" && (
            <>
              <MonthPicker selectedDate={selectedDate} onDateChange={setSelectedDate}
                viewMode={viewMode} onViewModeChange={setViewMode} />
              {viewMode === "month" ? (
                <>
                  <Dashboard transactions={monthTransactions} />
                  {showBudgetAlerts && (
                    <BudgetAlerts transactions={monthTransactions} categories={categories} />
                  )}
                  <DashboardCharts monthTx={monthTransactions} transactions={transactions}
                    categories={categories} selectedDate={selectedDate} />
                  <MonthInsights transactions={monthTransactions} selectedDate={selectedDate} />
                </>
              ) : (
                <AnnualView allTransactions={transactions} selectedYear={selectedDate.year} compact />
              )}
            </>
          )}

          {view === "transactions" && (
            <TransactionList
              transactions={transactions}
              onAddTransaction={addTransaction}
              onDeleteTransaction={deleteTransaction}
              onEditTransaction={updateTransaction}
            />
          )}

          {view === "analysis" && (
            <>
              <AnalysisView transactions={transactions} categories={categories}
                selectedDate={selectedDate} onDateChange={setSelectedDate}
                viewMode={viewMode} onViewModeChange={setViewMode} />
              <ExportData transactions={transactions} categories={categories} onImported={reload} />
            </>
          )}

          {view === "goals" && <SavingsGoals />}

          {view === "categories" && <CategoryManager />}

          {view === "account" && (
            <Account
              user={user}
              onSignOut={signOut}
              transactions={transactions}
              categories={categories}
              stats={{
                transactionsCount: transactions.length,
                categoriesCount: categories.length,
              }}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
}

export default AppRoot;
