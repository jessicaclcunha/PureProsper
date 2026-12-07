import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";
import { fromDbTransaction, toDbTransaction } from "../lib/mappers";

/** Carrega e gere as transações do utilizador (CRUD com estado local sincronizado). */
const useTransactions = (userId) => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .is("group_id", null) // ignora dados de antigas "contas de grupo"
      .order("date", { ascending: false });
    if (error) { console.error(error); return null; }
    return (data || []).map(fromDbTransaction);
  }, [userId]);

  useEffect(() => {
    if (!userId) { setTransactions([]); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    fetchAll().then(rows => {
      if (cancelled) return;
      if (rows) setTransactions(rows);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [userId, fetchAll]);

  /** Volta a carregar do servidor (ex: depois de importar um CSV). */
  const reload = useCallback(async () => {
    const rows = await fetchAll();
    if (rows) setTransactions(rows);
  }, [fetchAll]);

  const addTransaction = useCallback(async (t) => {
    const { data, error } = await supabase
      .from("transactions")
      .insert(toDbTransaction(t, userId))
      .select()
      .single();
    if (error) { console.error(error); return { error }; }
    setTransactions(prev => [fromDbTransaction(data), ...prev]);
    return { error: null };
  }, [userId]);

  const deleteTransaction = useCallback(async (id) => {
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) { console.error(error); return { error }; }
    setTransactions(prev => prev.filter(t => t.id !== id));
    return { error: null };
  }, [userId]);

  const updateTransaction = useCallback(async (id, changes) => {
    const { user_id: _ignored, ...row } = toDbTransaction(changes, userId);
    const { error } = await supabase
      .from("transactions")
      .update(row)
      .eq("id", id)
      .eq("user_id", userId);
    if (error) { console.error(error); return { error }; }
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...changes } : t));
    return { error: null };
  }, [userId]);

  return { transactions, loading, reload, addTransaction, deleteTransaction, updateTransaction };
};

export default useTransactions;
