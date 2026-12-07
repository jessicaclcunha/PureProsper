export const CURRENCIES = {
  EUR: { symbol: "€", label: "Euro (€)", position: "suffix" },
  USD: { symbol: "$", label: "Dólar americano (US$)", position: "prefix" },
  GBP: { symbol: "£", label: "Libra esterlina (£)", position: "prefix" },
  BRL: { symbol: "R$", label: "Real brasileiro (R$)", position: "prefix" },
};

export const DEFAULT_CURRENCY = "EUR";

export const currencySymbol = (code = DEFAULT_CURRENCY) =>
  (CURRENCIES[code] || CURRENCIES[DEFAULT_CURRENCY]).symbol;


export const formatCurrency = (value, code = DEFAULT_CURRENCY, options = {}) => {
  const { decimals = 2, showSign = false } = options;
  const cur = CURRENCIES[code] || CURRENCIES[DEFAULT_CURRENCY];
  const n = Number(value) || 0;
  const abs = Math.abs(n).toFixed(decimals);
  const amountStr = cur.position === "prefix" ? `${cur.symbol}${abs}` : `${abs}${cur.symbol}`;

  if (showSign) {
    const sign = n > 0 ? "+" : n < 0 ? "−" : "";
    return `${sign}${amountStr}`;
  }
  return n < 0 ? `-${amountStr}` : amountStr;
};
/**
 * Converte o texto escrito pelo utilizador num número.
 * Aceita vírgula ou ponto decimal ("12,5", "12.50") e separador de milhares
 * ("1.234,56", "1,234.56"). Devolve NaN se estiver vazio ou inválido.
 */
export const parseMoney = (raw) => {
  if (raw === null || raw === undefined) return NaN;
  if (typeof raw === "number") return raw;
  let v = String(raw).trim().replace(/\s/g, "");
  if (!v) return NaN;
  const lastComma = v.lastIndexOf(","), lastDot = v.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // o último separador é o decimal; o outro é de milhares
    v = lastComma > lastDot ? v.replace(/\./g, "").replace(",", ".") : v.replace(/,/g, "");
  } else {
    v = v.replace(",", ".");
  }
  return /^-?\d*\.?\d+$|^-?\d+\.$/.test(v) ? parseFloat(v) : NaN;
};

/** Número → texto para um campo de valor em pt-PT ("12,5"). Vazio se 0/indefinido. */
export const toMoneyInput = (n) =>
  n === null || n === undefined || Number(n) === 0 ? "" : String(n).replace(".", ",");
