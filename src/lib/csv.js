/* Utilitários CSV para exportar/importar transações.
   Formato: Data,Descrição,Tipo,Categoria,Valor
            31/12/2025,Supermercado,Despesa,Alimentação,45.30 */

export const CSV_HEADERS = ["Data", "Descrição", "Tipo", "Categoria", "Valor"];

/** Escapa um campo: envolve em aspas se tiver vírgula, aspas ou quebra de linha. */
const escapeField = (value) => {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

export const toCSV = (rows) => rows.map(row => row.map(escapeField).join(",")).join("\n");

/** Divide uma linha CSV, suportando campos entre aspas com vírgulas (ex: "Renda, Casa"). */
export const parseCSVLine = (line) => {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result.map(v => v.trim());
};

/** Aceita dd/mm/aaaa (pt-PT) ou aaaa-mm-dd. Devolve Date local ao meio-dia, ou null. */
export const parseCSVDate = (raw) => {
  if (!raw) return null;
  const pt = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let d;
  if (pt) d = new Date(Number(pt[3]), Number(pt[2]) - 1, Number(pt[1]), 12);
  else if (iso) d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 12);
  else d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

/** Aceita "45.30", "45,30" e "1.234,56". */
export const parseCSVAmount = (raw) => {
  if (!raw) return NaN;
  let v = raw.replace(/[\s€$£R]/g, "");
  if (v.includes(",") && v.includes(".")) v = v.replace(/\./g, "").replace(",", ".");
  else v = v.replace(",", ".");
  return parseFloat(v);
};

export const parseCSVType = (raw) => {
  const v = (raw || "").trim().toLowerCase();
  if (v === "receita" || v === "income") return "income";
  if (v === "despesa" || v === "expense") return "expense";
  return null;
};
