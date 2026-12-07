import { resetLocalData } from "../../lib/localClient";

/** Aviso visível só em localhost: a app está a usar dados de teste locais. */
const LocalModeBanner = () => {
  const handleReset = () => {
    if (!window.confirm("Apagar os dados locais e voltar aos dados de exemplo?")) return;
    resetLocalData();
    window.location.reload();
  };

  return (
    <div className="local-mode-banner">
      <span>🧪 Modo local — dados de teste guardados só neste browser</span>
      <button type="button" onClick={handleReset} className="local-mode-reset">
        Repor dados
      </button>
    </div>
  );
};

export default LocalModeBanner;
