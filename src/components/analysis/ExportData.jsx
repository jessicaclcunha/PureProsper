import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { toDbTransaction } from "../../lib/mappers";
import { toInputDate } from "../../lib/dates";
import { downloadFile, downloadJSON } from "../../lib/download";
import {
  CSV_HEADERS, toCSV, parseCSVLine, parseCSVDate, parseCSVAmount, parseCSVType,
} from "../../lib/csv";

const readFileAsText = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsText(file);
});

const categoryMatchesType = (cat, type) =>
  !cat.type || cat.type === "both" || cat.type === type;

/* Campos da tabela categories que podem ser restaurados de um backup */
const CATEGORY_FIELDS = ["name", "color", "icon", "budget", "type"];
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]]));

const ExportData = ({ transactions, categories, onImported }) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const today = toInputDate();

  const exportToCSV = () => {
    const rows = transactions.map(t => {
      const category = categories.find(c => c.id === t.categoryId);
      return [
        new Date(t.date).toLocaleDateString("pt-PT"),
        t.description,
        t.type === "income" ? "Receita" : "Despesa",
        category?.name || "Sem categoria",
        t.amount.toFixed(2),
      ];
    });
    // BOM para o Excel reconhecer acentos (UTF-8)
    downloadFile("\uFEFF" + toCSV([CSV_HEADERS, ...rows]), `financas_${today}.csv`, "text/csv;charset=utf-8;");
  };

  const exportToJSON = () => {
    const sum = (type) => transactions.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
    downloadJSON({
      exportDate: new Date().toISOString(),
      transactions, categories,
      stats: {
        totalTransactions: transactions.length,
        totalIncome: sum("income"),
        totalExpenses: sum("expense"),
      },
    }, `financas_${today}.json`);
  };

  const createBackup = async () => {
    const { data: goals, error } = await supabase
      .from("savings_goals").select("*").eq("user_id", user.id);
    if (error) console.error(error);
    downloadJSON({
      version: "3.0",
      exportDate: new Date().toISOString(),
      transactions, categories,
      savingsGoals: goals || [],
    }, `backup_financas_${today}.json`);
  };

  const restoreBackup = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;

    let backup;
    try {
      backup = JSON.parse(await readFileAsText(file));
    } catch (err) {
      console.error(err);
      alert("Erro ao restaurar backup. Ficheiro inválido.");
      return;
    }
    if (!window.confirm("Isto vai adicionar os dados do backup à tua conta atual. Continuar?")) return;

    setBusy(true);
    try {
      const categoryIdMap = {};

      if (backup.categories?.length) {
        const { data: inserted, error } = await supabase
          .from("categories")
          .insert(backup.categories.map(c => ({ ...pick(c, CATEGORY_FIELDS), user_id: user.id })))
          .select();
        if (error) throw new Error("categorias", { cause: error });
        // insert devolve as linhas pela mesma ordem
        backup.categories.forEach((oldCat, i) => {
          if (inserted[i]) categoryIdMap[oldCat.id] = inserted[i].id;
        });
      }

      if (backup.transactions?.length) {
        const { error } = await supabase.from("transactions").insert(
          backup.transactions.map(t => toDbTransaction({
            ...t,
            categoryId: t.categoryId != null ? (categoryIdMap[t.categoryId] ?? null) : null,
          }, user.id))
        );
        if (error) throw new Error("transações", { cause: error });
      }

      if (backup.savingsGoals?.length) {
        const { error } = await supabase.from("savings_goals").insert(
          backup.savingsGoals.map(g => ({
            name: g.name, target: g.target, saved: g.saved ?? 0, deadline: g.deadline,
            user_id: user.id,
          }))
        );
        if (error) throw new Error("metas", { cause: error });
      }

      alert("Backup restaurado com sucesso! A página será recarregada.");
      window.location.reload();
    } catch (err) {
      console.error(err.cause || err);
      alert(`Erro ao restaurar ${err.message || "backup"}.`);
    } finally {
      setBusy(false);
    }
  };

  /* ── Importar transações de um ficheiro CSV ──
     Aceita o formato produzido por "Exportar CSV" (Data,Descrição,Tipo,Categoria,Valor),
     com data dd/mm/aaaa ou aaaa-mm-dd, tipo "Receita"/"Despesa" (ou "income"/"expense")
     e valor com ponto ou vírgula decimal. */
  const importFromCSV = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;

    let text;
    try {
      text = await readFileAsText(file);
    } catch (err) {
      console.error(err);
      alert("Erro ao ler o ficheiro CSV. Verifica se o formato está correto.");
      return;
    }

    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) {
      alert("O ficheiro CSV não tem transações para importar.");
      return;
    }

    const parsedRows = [];
    const errors = [];

    lines.slice(1).forEach((line, idx) => {
      const [dateRaw, description, typeRaw, categoryName, amountRaw] = parseCSVLine(line);
      const date = parseCSVDate(dateRaw);
      const type = parseCSVType(typeRaw);
      const amount = parseCSVAmount(amountRaw);

      if (!date || !type || isNaN(amount) || amount <= 0) {
        errors.push(idx + 2); // +2: cabeçalho e índice 0-based
        return;
      }

      const name = (categoryName || "").trim().toLowerCase();
      const category = categories.find(c => c.name.toLowerCase() === name && categoryMatchesType(c, type));

      parsedRows.push(toDbTransaction({
        categoryId: category?.id ?? null,
        description: description?.trim() || (type === "income" ? "Receita" : "Despesa"),
        amount,
        type,
        date,
      }, user.id));
    });

    if (parsedRows.length === 0) {
      alert("Não foi possível ler nenhuma transação válida do ficheiro.");
      return;
    }

    const confirmMsg = errors.length > 0
      ? `Foram encontradas ${parsedRows.length} transações válidas (${errors.length} linha(s) inválida(s) serão ignoradas: ${errors.join(", ")}). Importar?`
      : `Foram encontradas ${parsedRows.length} transações. Importar?`;
    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    const { error } = await supabase.from("transactions").insert(parsedRows);
    setBusy(false);

    if (error) {
      console.error(error);
      alert("Erro ao importar as transações.");
      return;
    }
    await onImported?.();
    alert(`${parsedRows.length} transação(ões) importada(s) com sucesso!`);
  };

  return (
    <div className="export-section">
      <h3 className="section-title" style={{ marginBottom: '20px' }}>Exportar & Backup</h3>
      <div className="export-grid">

        {/* ── Cartão 1: Transações (CSV) ── */}
        <div className="export-card">
          <h4 className="export-title">Transações (CSV)</h4>
          <p className="export-description">
            Exporta para Excel/Sheets ou importa transações a partir de um ficheiro CSV
          </p>
          <div className="export-actions">
            <button onClick={exportToCSV} className="btn btn-primary btn-small">
              Exportar CSV
            </button>
            <label className="btn btn-secondary btn-small" style={{ cursor: 'pointer' }}>
              Importar CSV
              <input type="file" accept=".csv,text/csv" onChange={importFromCSV} style={{ display: 'none' }} disabled={busy} />
            </label>
          </div>
        </div>

        {/* ── Cartão 2: Backup Completo (JSON) ── */}
        <div className="export-card">
          <h4 className="export-title">Backup Completo (JSON)</h4>
          <p className="export-description">
            Exporta os teus dados, cria um backup completo (inclui metas) ou restaura um anterior
          </p>
          <div className="export-actions">
            <button onClick={exportToJSON} className="btn btn-secondary btn-small">
              Exportar JSON
            </button>
            <button onClick={createBackup} className="btn btn-success btn-small">
              Criar Backup
            </button>
            <label className="btn btn-secondary btn-small" style={{ cursor: 'pointer' }}>
              Restaurar
              <input type="file" accept=".json" onChange={restoreBackup} style={{ display: 'none' }} disabled={busy} />
            </label>
          </div>
        </div>

      </div>
      <div className="card" style={{ marginTop: '24px', background: 'var(--warning-light)' }}>
        <p style={{ fontSize: '13px', color: 'var(--burgundy-900)' }}>
          ⚠️ <strong>Importante:</strong> Ao importar ou restaurar, os dados são <em>adicionados</em> aos atuais (não substituem). Elimina manualmente duplicados se necessário. Na importação de CSV, categorias sem correspondência exata pelo nome ficam como "Sem categoria".
        </p>
      </div>
    </div>
  );
};

export default ExportData;