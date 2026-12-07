export const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export const MONTH_NAMES_SHORT = MONTH_NAMES.map(m => m.slice(0, 3));

const pad = (n) => String(n).padStart(2, "0");

/** Data local → "aaaa-mm-dd" (para <input type="date">). Evita o desvio de fuso do toISOString. */
export const toInputDate = (value = new Date()) => {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** "aaaa-mm-dd" → timestamp local ao meio-dia (seguro contra mudanças de fuso/hora de verão). */
export const fromInputDate = (str) => {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};

export const isInMonth = (timestamp, { month, year }) => {
  const d = new Date(timestamp);
  return d.getMonth() === month && d.getFullYear() === year;
};

export const currentPeriod = () => {
  const now = new Date();
  return { month: now.getMonth(), year: now.getFullYear() };
};

export const shiftMonth = ({ month, year }, delta) => {
  const d = new Date(year, month + delta, 1);
  return { month: d.getMonth(), year: d.getFullYear() };
};
