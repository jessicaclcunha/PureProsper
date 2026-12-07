import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import { DEFAULT_CATEGORIES } from "../lib/defaultCategories";

const CategoriesContext = createContext(null);


export const CategoriesProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) { setCategories([]); setLoading(false); return; }
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      // group_id null: ignora categorias de antigas "contas de grupo"
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("user_id", userId)
        .is("group_id", null)
        .order("id");

      if (cancelled) return;
      if (error) { console.error(error); setLoading(false); return; }

      if (data.length === 0) {
        const { data: seeded, error: seedError } = await supabase
          .from("categories")
          .insert(DEFAULT_CATEGORIES.map(c => ({ ...c, user_id: userId })))
          .select();
        if (seedError) console.error(seedError);
        if (!cancelled) setCategories(seeded || []);
      } else {
        setCategories(data);
      }
      if (!cancelled) setLoading(false);
    };

    load();
    return () => { cancelled = true; };
  }, [userId]);

  const addCategory = useCallback(async (newCategory) => {
    const { data, error } = await supabase
      .from("categories")
      .insert({ ...newCategory, user_id: userId })
      .select()
      .single();
    if (error) { console.error(error); return { error }; }
    setCategories(prev => [...prev, data]);
    return { error: null };
  }, [userId]);

  const updateCategory = useCallback(async (id, updatedCategory) => {
    const { error } = await supabase
      .from("categories")
      .update(updatedCategory)
      .eq("id", id)
      .eq("user_id", userId);
    if (error) { console.error(error); return { error }; }
    setCategories(prev => prev.map(cat => cat.id === id ? { ...cat, ...updatedCategory } : cat));
    return { error: null };
  }, [userId]);

  const deleteCategory = useCallback(async (id) => {
    const { error } = await supabase
      .from("categories")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) { console.error(error); return { error }; }
    setCategories(prev => prev.filter(cat => cat.id !== id));
    return { error: null };
  }, [userId]);

  const value = useMemo(
    () => ({ categories, loading, addCategory, updateCategory, deleteCategory }),
    [categories, loading, addCategory, updateCategory, deleteCategory]
  );

  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCategories = () => useContext(CategoriesContext);
