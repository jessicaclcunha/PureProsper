import { createClient } from "@supabase/supabase-js";
import { createLocalClient } from "./localClient";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/* Em desenvolvimento no localhost a app entra sem login e usa dados de teste
   guardados no browser (ver localClient.js). Para testar contra o Supabase real
   em localhost, define VITE_LOCAL_MODE=false no .env.local.
   Em produção (vite build) isto é sempre false e o cliente local nem é incluído. */
export const isLocalMode =
  import.meta.env.DEV &&
  import.meta.env.VITE_LOCAL_MODE !== "false" &&
  LOCAL_HOSTS.includes(window.location.hostname);

const createRemoteClient = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "Supabase não configurado: verifica se VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY estão definidas nas variáveis de ambiente do teu provedor de deploy (Vercel)."
    );
  }
  return createClient(url, anonKey);
};

export const supabase = isLocalMode ? createLocalClient() : createRemoteClient();
