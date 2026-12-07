/* Datas guardadas só como dia ("aaaa-mm-dd") ou à meia-noite UTC (formato antigo)
   seriam lidas como o dia anterior em fusos atrás de UTC (ex: Brasil) e a transação
   de dia 1 caía no mês errado. Nesses casos usa-se o dia do calendário, ao meio-dia local. */
const parseDbDate = (value) => {
  const str = String(value);
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ]00:00:00(?:\.0+)?(?:Z|\+00(?::?00)?)?)?$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).getTime();
  return new Date(value).getTime();
};

export const fromDbTransaction = (row) => ({
  id: row.id,
  date: parseDbDate(row.date),
  description: row.description,
  amount: Number(row.amount),
  type: row.type,
  categoryId: row.category_id,
});

export const toDbTransaction = (t, userId) => ({
  user_id: userId,
  category_id: t.categoryId ?? null,
  description: t.description,
  amount: t.amount,
  type: t.type,
  date: new Date(t.date).toISOString(),
});

export const fromDbGoal = (row) => ({
  id: row.id,
  name: row.name,
  target: Number(row.target),
  saved: Number(row.saved),
  deadline: row.deadline,
  createdAt: new Date(row.created_at).getTime(),
});

export const toDbGoal = (g, userId) => ({
  user_id: userId,
  name: g.name,
  target: g.target,
  saved: g.saved ?? 0,
  deadline: g.deadline,
});
