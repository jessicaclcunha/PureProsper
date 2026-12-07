/* ──────────────────────────────────────────────────────────────
   Cliente "Supabase" falso para desenvolvimento em localhost.

   Imita só a parte da API que a app usa (auth + from().select/insert/
   update/delete com eq/is/order/single) e guarda tudo no localStorage.
   Entra automaticamente com um utilizador de teste e cria dados de
   exemplo na primeira vez. Nunca fala com o servidor real.
   ────────────────────────────────────────────────────────────── */
import { DEFAULT_CATEGORIES } from "./defaultCategories";

const DB_KEY = "pureprosper_local_db";
const SIGNED_OUT_KEY = "pureprosper_local_signed_out";
const USER_KEY = "pureprosper_local_user";

const LOCAL_USER_ID = "local-user";

const defaultUser = () => ({
  id: LOCAL_USER_ID,
  email: "teste@localhost",
  created_at: new Date(new Date().getFullYear(), 0, 1).toISOString(),
  user_metadata: { full_name: "Utilizador de Teste", currency: "EUR" },
});

/* ── Dados de exemplo: últimos 4 meses de movimentos plausíveis ── */
const buildSeed = () => {
  let nextId = 1;
  const now = new Date();
  const createdAt = now.toISOString();
  const row = (fields) => ({ id: nextId++, user_id: LOCAL_USER_ID, group_id: null, created_at: createdAt, ...fields });

  const categories = DEFAULT_CATEGORIES.map(c => row(c));
  const cat = Object.fromEntries(categories.map(c => [c.name, c.id]));

  // gerador pseudo-aleatório determinístico (dados iguais em cada reposição)
  let seed = 42;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const between = (min, max) => Math.round((min + rand() * (max - min)) * 100) / 100;

  const transactions = [];
  const add = (date, description, amount, type, categoryId = null) => {
    if (date > now) return; // nada no futuro
    transactions.push(row({ date: date.toISOString(), description, amount, type, category_id: categoryId }));
  };

  for (let back = 3; back >= 0; back--) {
    const y = now.getFullYear(), m = now.getMonth() - back;
    const day = (d) => new Date(y, m, d, 12);

    add(day(1), "Salário", 1650, "income");
    add(day(2), "Renda", 650, "expense", cat["Casa"]);
    add(day(8), "Eletricidade e água", between(55, 90), "expense", cat["Casa"]);
    [4, 11, 18, 25].forEach(d => add(day(d), "Supermercado", between(35, 95), "expense", cat["Alimentação"]));
    [6, 20].forEach(d => add(day(d), "Combustível", between(40, 60), "expense", cat["Transporte"]));
    add(day(13), "Jantar fora", between(25, 60), "expense", cat["Lazer"]);
    add(day(22), "Cinema", between(8, 16), "expense", cat["Lazer"]);
    if (back % 2 === 0) add(day(15), "Farmácia", between(10, 35), "expense", cat["Saúde"]);
    if (back === 1) add(day(17), "Venda de livros usados", 45, "income");
  }

  const savings_goals = [
    row({ name: "Fundo de emergência", target: 3000, saved: 1200, deadline: `${now.getFullYear() + 1}-06-30` }),
    row({ name: "Férias", target: 800, saved: 800, deadline: `${now.getFullYear()}-12-31` }),
  ];

  return { nextId, tables: { categories, transactions, savings_goals } };
};

const loadDb = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY));
    if (saved?.tables) return saved;
  } catch { /* dados corrompidos: recria */ }
  const db = buildSeed();
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
};

const saveDb = (db) => localStorage.setItem(DB_KEY, JSON.stringify(db));

/** Apaga os dados locais (voltam a ser criados os dados de exemplo). */
export const resetLocalData = () => {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(SIGNED_OUT_KEY);
};

/* ── Query builder: thenable, como o do supabase-js ── */
class LocalQuery {
  constructor(table) {
    this.table = table;
    this.op = null;
    this.payload = null;
    this.filters = [];
    this.orderBy = null;
    this.returning = false;
    this.singleRow = false;
  }

  select() { if (this.op) this.returning = true; else this.op = "select"; return this; }
  insert(rows) { this.op = "insert"; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
  update(values) { this.op = "update"; this.payload = values; return this; }
  delete() { this.op = "delete"; return this; }
  eq(col, value) { this.filters.push(r => r[col] === value); return this; }
  is(col, value) { this.filters.push(r => (r[col] ?? null) === value); return this; }
  order(col, { ascending = true } = {}) { this.orderBy = { col, ascending }; return this; }
  single() { this.singleRow = true; return this; }

  run() {
    const db = loadDb();
    const rows = db.tables[this.table] ?? (db.tables[this.table] = []);
    const matches = (r) => this.filters.every(f => f(r));
    let data = null;

    if (this.op === "select") {
      data = rows.filter(matches);
      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        data.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (ascending ? 1 : -1));
      }
    } else if (this.op === "insert") {
      const inserted = this.payload.map(r => ({
        group_id: null, created_at: new Date().toISOString(), ...r, id: db.nextId++,
      }));
      rows.push(...inserted);
      data = this.returning ? inserted : null;
    } else if (this.op === "update") {
      rows.filter(matches).forEach(r => Object.assign(r, this.payload));
    } else if (this.op === "delete") {
      db.tables[this.table] = rows.filter(r => !matches(r));
    }

    if (this.op !== "select") saveDb(db);

    data = data && JSON.parse(JSON.stringify(data)); // cópia, como viria da rede
    if (this.singleRow) data = data?.[0] ?? null;
    return { data, error: null };
  }

  then(resolve, reject) {
    return Promise.resolve().then(() => this.run()).then(resolve, reject);
  }
}

/* ── Auth falso: sessão automática com o utilizador de teste ── */
const createLocalAuth = () => {
  const listeners = new Set();

  const getUser = () => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)) || defaultUser(); }
    catch { return defaultUser(); }
  };
  const currentSession = () =>
    localStorage.getItem(SIGNED_OUT_KEY) ? null : { access_token: "local", user: getUser() };
  const emit = (event) => listeners.forEach(cb => cb(event, currentSession()));

  return {
    getSession: async () => ({ data: { session: currentSession() }, error: null }),
    onAuthStateChange: (cb) => {
      listeners.add(cb);
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    },
    signInWithOAuth: async () => {
      localStorage.removeItem(SIGNED_OUT_KEY);
      emit("SIGNED_IN");
      return { data: {}, error: null };
    },
    signOut: async () => {
      localStorage.setItem(SIGNED_OUT_KEY, "1");
      emit("SIGNED_OUT");
      return { error: null };
    },
    updateUser: async ({ data }) => {
      const user = getUser();
      user.user_metadata = { ...user.user_metadata, ...data };
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      emit("USER_UPDATED");
      return { data: { user }, error: null };
    },
  };
};

export const createLocalClient = () => ({
  auth: createLocalAuth(),
  from: (table) => new LocalQuery(table),
});
