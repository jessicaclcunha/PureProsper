/* Ponto único para os gráficos da app:
   - regista os módulos do chart.js uma só vez;
   - aplica o tema (fonte, tooltips, cores) por omissão;
   - traduz "var(--cor)" para a cor real: o canvas do chart.js não entende variáveis CSS,
     por isso antes as linhas e grelhas apareciam pretas/cinzentas. */
import { createElement } from "react";
import {
  Bar as RBar, Line as RLine, Doughnut as RDoughnut,
} from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, ArcElement, Tooltip, Legend, Filler,
  BarController, LineController, DoughnutController,
} from "chart.js";

// Os controllers permitem gráficos mistos (ex: barras + linha de média)
ChartJS.register(
  CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement,
  Tooltip, Legend, Filler, BarController, LineController, DoughnutController,
);

const cache = new Map();
/** Lê o valor de uma variável CSS definida em :root. */
// eslint-disable-next-line react-refresh/only-export-components
export const cssVar = (name) => {
  if (!cache.has(name)) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    cache.set(name, value || "#888");
  }
  return cache.get(name);
};

const VAR_RE = /var\((--[\w-]+)\)/g;
const resolve = (value) => {
  if (typeof value === "string") return value.includes("var(") ? value.replace(VAR_RE, (_, n) => cssVar(n)) : value;
  if (Array.isArray(value)) return value.map(resolve);
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const k in value) out[k] = resolve(value[k]);
    return out;
  }
  return value; // funções, números, etc.
};

/* Tema por omissão */
ChartJS.defaults.font.family = "'Inter', system-ui, sans-serif";
ChartJS.defaults.color = "#8A7866";
ChartJS.defaults.borderColor = "#F0EBE0";
Object.assign(ChartJS.defaults.plugins.tooltip, {
  backgroundColor: "#4A1D1D",
  titleColor: "#FCFAF7",
  bodyColor: "#FCFAF7",
  padding: 10,
  cornerRadius: 8,
  boxPadding: 4,
  usePointStyle: true,
});
ChartJS.defaults.plugins.legend.labels.usePointStyle = true;

const withTheme = (Component) => {
  const Themed = ({ data, options, ...rest }) =>
    createElement(Component, { data: resolve(data), options: resolve(options), ...rest });
  return Themed;
};

export const Bar = withTheme(RBar);
export const Line = withTheme(RLine);
export const Doughnut = withTheme(RDoughnut);
