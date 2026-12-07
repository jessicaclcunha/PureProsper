import { useState, useEffect, useRef } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { useCurrency } from "../../contexts/CurrencyContext";
import { fromDbGoal, toDbGoal } from "../../lib/mappers";
import { toInputDate } from "../../lib/dates";
import { parseMoney, toMoneyInput } from "../../lib/currency";
import MoneyInput from "../common/MoneyInput";

/* Prazo "aaaa-mm-dd" tratado como data local (o new Date("aaaa-mm-dd") seria UTC). */
const parseDeadline = (deadline) => {
  const [y, m, d] = String(deadline).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Dias de calendário até ao prazo (0 = hoje, negativo = expirado). */
const daysUntil = (deadline) => {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parseDeadline(deadline) - start) / 86400000);
};

/** Meses em que ainda se pode poupar, incluindo o atual e o do prazo (mínimo 1).
    Antes era dias/30, o que num prazo de 3 dias dava "por mês" = 10× o que falta. */
const monthsUntil = (deadline) => {
  const d = parseDeadline(deadline), now = new Date();
  return Math.max(1, (d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()) + 1);
};

const AnimatedProgressBar = ({ progress, isCompleted, isOverdue }) => {
  const [displayed, setDisplayed] = useState(0);
  const [particles, setParticles] = useState([]);
  const [shine, setShine] = useState(false);
  const prevProgress = useRef(0);
  const isOver = progress > 100;

  useEffect(() => {
    const target = progress; // SEM limitar a 100
    const start = prevProgress.current;
    const diff = target - start;
    if (diff === 0) return;

    const duration = 900;
    const startTime = performance.now();

    const animate = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(start + diff * eased);
      if (t < 1) requestAnimationFrame(animate);
      else {
        prevProgress.current = target;
        if (target >= 100 && start < 100) {
          setShine(true);
          setParticles(Array.from({ length: 12 }, (_, i) => ({
            id: Date.now() + i,
            angle: (i / 12) * 360,
            emoji: ["🎉","⭐","✨","🎊","💰","🏆","🌟","💎"][i % 8],
          })));
          setTimeout(() => setParticles([]), 1600);
          setTimeout(() => setShine(false), 800);
        }
      }
    };
    requestAnimationFrame(animate);
  }, [progress]);

  const getBarColor = () => {
    if (isCompleted && isOver) return "linear-gradient(90deg,#5a8f5a,#6B9B6B,#8BC48B,#a8d4a8)";
    if (isCompleted)  return "linear-gradient(90deg,#5a8f5a,#6B9B6B,#8BC48B)";
    if (isOverdue)    return "linear-gradient(90deg,#C07878,#D89090)";
    if (displayed > 75) return "linear-gradient(90deg,#6B2D2D,#A85252,#C46B6B,#D4A574)";
    if (displayed > 40) return "linear-gradient(90deg,#8B3D3D,#A85252,#C46B6B)";
    return "linear-gradient(90deg,#8B3D3D,#A85252)";
  };

  // largura visual: máx 100% na barra, mas mostramos overflow com efeito
  const visualWidth = Math.min(displayed, 100);

  return (
    <div className="goal-progress-wrapper" style={{ position: "relative" }}>
      <div className="goal-progress-bar" style={{ overflow: "visible" }}>
        {/* Barra principal */}
        <div
          className={`goal-progress-fill ${shine ? "goal-shine" : ""}`}
          style={{
            width: `${visualWidth}%`,
            background: getBarColor(),
            transition: "width 0.05s linear",
            borderRadius: "999px",
          }}
        />
        {/* Overflow pulse (quando >100%) */}
        {isOver && (
          <div style={{
            position: "absolute", top: "-3px", right: 0,
            width: "16px", height: "16px", borderRadius: "50%",
            background: "var(--success)",
            boxShadow: "0 0 0 4px rgba(107,155,107,0.25)",
            animation: "pulse-tip 1.2s ease-in-out infinite",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "9px",
          }}>+</div>
        )}
        {/* Ponto animado na ponta (quando entre 2–99%) */}
        {displayed > 2 && displayed < 100 && !isOver && (
          <div className="goal-progress-tip" style={{ left: `${visualWidth}%` }} />
        )}
      </div>

      {/* Partículas de celebração */}
      {particles.map(p => (
        <span key={p.id} className="goal-particle" style={{ "--angle": `${p.angle}deg` }}>
          {p.emoji}
        </span>
      ))}

      {/* Milestones */}
      <div className="goal-milestones">
        {[25, 50, 75, 100].map(m => (
          <div
            key={m}
            className={`goal-milestone ${displayed >= m ? "reached" : ""}`}
            style={{ left: `${m}%`, background: m === 100 ? (displayed >= 100 ? "var(--success)" : "var(--beige-400)") : undefined }}
            title={`${m}%`}
          />
        ))}
      </div>
    </div>
  );
};

/* ── Counter animado ── */
const AnimatedValue = ({ value, decimals = 2 }) => {
  const { formatCurrency } = useCurrency();
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    const duration = 600;
    const startTime = performance.now();
    const animate = (now) => {
      const t = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayed(start + (end - start) * eased);
      if (t < 1) requestAnimationFrame(animate);
      else prevRef.current = end;
    };
    requestAnimationFrame(animate);
  }, [value]);

  return <span>{formatCurrency(displayed, { decimals })}</span>;
};

/* ── Modal de edição ── */
const GoalEditModal = ({ goal, onSave, onCancel }) => {
  const { symbol } = useCurrency();
  const [formData, setFormData] = useState({
    name: goal.name, target: toMoneyInput(goal.target),
    deadline: goal.deadline, saved: toMoneyInput(goal.saved),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const target = parseMoney(formData.target);
    const saved = formData.saved === "" ? 0 : parseMoney(formData.saved);
    if (isNaN(target) || target <= 0 || isNaN(saved) || saved < 0) {
      alert("Valores inválidos. Usa números como 500 ou 500,50.");
      return;
    }
    onSave({ ...formData, target, saved });
  };

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title">Editar Meta</h3>
          <button onClick={onCancel} className="modal-close">×</button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: "20px" }}>
          <div className="form-group">
            <label className="form-label">Nome da Meta</label>
            <input type="text" value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              className="form-input" required />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Valor Alvo ({symbol})</label>
              <MoneyInput value={formData.target}
                onChange={v => setFormData({ ...formData, target: v })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Data Alvo</label>
              <input type="date" value={formData.deadline}
                onChange={e => setFormData({ ...formData, deadline: e.target.value })}
                className="form-input" required />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Valor Poupado ({symbol})</label>
            <MoneyInput value={formData.saved} placeholder="0"
              onChange={v => setFormData({ ...formData, saved: v })} />
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Guardar</button>
            <button type="button" onClick={onCancel} className="btn btn-secondary" style={{ flex: 1 }}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ── Componente principal ── */
const SavingsGoals = () => {
  const { user } = useAuth();
  const { symbol, formatCurrency } = useCurrency();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState(null);
  const [celebratingId, setCelebratingId] = useState(null);
  const [newGoal, setNewGoal] = useState({ name: "", target: "", deadline: "" });

  useEffect(() => {
    if (!user) { setGoals([]); return; }

    setLoading(true);
    supabase
      .from("savings_goals")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at")
      .then(({ data, error }) => {
        if (error) console.error(error);
        else setGoals((data || []).map(fromDbGoal));
        setLoading(false);
      });
  }, [user]);

  const handleAddGoal = async (e) => {
    e.preventDefault();

    const target = parseMoney(newGoal.target);
    if (isNaN(target) || target <= 0) {
      alert("Indica um valor alvo maior que zero (ex: 500 ou 500,50).");
      return;
    }
    const payload = {
      name: newGoal.name,
      target,
      deadline: newGoal.deadline,
      saved: 0,
    };

    const { data, error } = await supabase
      .from("savings_goals")
      .insert(toDbGoal(payload, user.id))
      .select()
      .single();

    if (error) { console.error(error); return; }

    setGoals(prev => [...prev, fromDbGoal(data)]);
    setNewGoal({ name: "", target: "", deadline: "" });
    setIsAddingGoal(false);
  };

  const handleEditGoal = async (id, updated) => {
    const { error } = await supabase
      .from("savings_goals")
      .update({
        name: updated.name,
        target: updated.target,
        deadline: updated.deadline,
        saved: updated.saved,
      })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) { console.error(error); return; }

    setGoals(prev => prev.map(g => g.id === id ? { ...g, ...updated } : g));
    setEditingGoalId(null);
  };

  const handleDeleteGoal = async (id) => {
    if (!window.confirm("Eliminar esta meta?")) return;

    const { error } = await supabase
      .from("savings_goals")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) { console.error(error); return; }

    setGoals(prev => prev.filter(g => g.id !== id));
  };

  const handleUpdateSaved = async (id, amount) => {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;

    const newSaved = Math.max(0, goal.saved + amount);
    const wasComplete = goal.saved >= goal.target;
    const nowComplete = newSaved >= goal.target;

    const { error } = await supabase
      .from("savings_goals")
      .update({ saved: newSaved })
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) { console.error(error); return; }

    setGoals(prev => prev.map(g => g.id === id ? { ...g, saved: newSaved } : g));

    if (!wasComplete && nowComplete) {
      setCelebratingId(id);
      setTimeout(() => setCelebratingId(null), 3000);
    }
  };

  const handleCustomAmount = (id) => {
    const amount = prompt(`Valor a adicionar (${symbol}) — use negativo para remover:`);
    const value = parseMoney(amount);
    if (!isNaN(value) && value !== 0) handleUpdateSaved(id, value);
    else if (amount) alert("Valor inválido. Usa números como 20 ou 20,50.");
  };

  const totalTarget = goals.reduce((s, g) => s + g.target, 0);
  const totalSaved  = goals.reduce((s, g) => s + g.saved,  0);
  const completedCount = goals.filter(g => g.saved >= g.target).length;
  const editingGoal = goals.find(g => g.id === editingGoalId);

  if (loading) {
    return (
      <section className="section">
        <h2 className="section-title" style={{ marginBottom: "16px" }}>Metas de Poupança</h2>
        <div className="empty-state">
          <div className="empty-description">A carregar metas...</div>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Metas de Poupança</h2>
          {goals.length > 0 && (
            <p style={{ fontSize: "13px", color: "var(--beige-700)", marginTop: "4px" }}>
              {completedCount}/{goals.length} concluídas · {formatCurrency(totalSaved, { decimals: 0 })} / {formatCurrency(totalTarget, { decimals: 0 })}
            </p>
          )}
        </div>
        {!isAddingGoal && (
          <button onClick={() => setIsAddingGoal(true)} className="btn btn-primary">
            + Nova Meta
          </button>
        )}
      </div>

      {/* Barra global */}
      {goals.length > 1 && (
        <div style={{ marginBottom: "24px", background: "white", padding: "16px", borderRadius: "10px", border: "1px solid var(--beige-300)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", fontSize: "13px", color: "var(--beige-700)", fontWeight: 600 }}>
            <span>Progresso Global</span>
            <span>{totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(0) : 0}%</span>
          </div>
          <AnimatedProgressBar
            progress={totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0}
            isCompleted={totalSaved >= totalTarget && totalTarget > 0}
            isOverdue={false}
          />
        </div>
      )}

      {/* Form nova meta */}
      {isAddingGoal && (
        <div className="card fade-in" style={{ marginBottom: "24px" }}>
          <form onSubmit={handleAddGoal}>
            <div className="form-group">
              <label className="form-label">Nome da Meta</label>
              <input type="text" placeholder="Ex: Férias, Carro novo..."
                value={newGoal.name} onChange={e => setNewGoal({ ...newGoal, name: e.target.value })}
                className="form-input" required autoFocus />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Valor Alvo ({symbol})</label>
                <MoneyInput placeholder="0,00" value={newGoal.target}
                  onChange={v => setNewGoal({ ...newGoal, target: v })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Data Alvo</label>
                <input type="date" value={newGoal.deadline}
                  onChange={e => setNewGoal({ ...newGoal, deadline: e.target.value })}
                  className="form-input" min={toInputDate()} required />
              </div>
            </div>
            <div style={{ display: "flex", gap: "12px" }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Criar Meta</button>
              <button type="button" onClick={() => { setIsAddingGoal(false); setNewGoal({ name: "", target: "", deadline: "" }); }}
                className="btn btn-secondary" style={{ flex: 1 }}>Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {goals.length === 0 && !isAddingGoal ? (
        <div className="empty-state">
          <div className="empty-icon">🎯</div>
          <div className="empty-title">Nenhuma meta definida</div>
          <div className="empty-description">Crie metas de poupança para alcançar os seus objetivos</div>
        </div>
      ) : (
        <div className="goals-grid">
          {goals.map(goal => {
            const progress   = goal.target > 0 ? (goal.saved / goal.target) * 100 : 0;
            const daysLeft   = daysUntil(goal.deadline);
            const isOverdue  = daysLeft < 0;
            const isCompleted = goal.saved >= goal.target;
            const isOver     = goal.saved > goal.target;
            const isCelebrating = celebratingId === goal.id;
            const remaining  = goal.target - goal.saved;
            const monthlyNeeded = daysLeft >= 0 && remaining > 0
              ? remaining / monthsUntil(goal.deadline) : null;
            const overAmount = isOver ? goal.saved - goal.target : null;

            return (
              <div key={goal.id}
                className={`goal-card ${isCompleted ? "goal-completed" : ""} ${isCelebrating ? "goal-celebrating" : ""}`}
                style={{
                  transition: "transform 0.3s, box-shadow 0.3s",
                  transform: isCelebrating ? "scale(1.02)" : "scale(1)",
                  position: "relative", overflow: "hidden",
                }}
              >
                {/* Confetti */}
                {isCelebrating && (
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none", overflow: "hidden", borderRadius: "8px", zIndex: 10 }}>
                    {Array.from({ length: 18 }).map((_, i) => (
                      <span key={i} style={{
                        position: "absolute", left: `${Math.random() * 100}%`, top: "-20px",
                        fontSize: "18px",
                        animation: `confetti-fall ${0.8 + Math.random() * 1.2}s ease-in forwards`,
                        animationDelay: `${Math.random() * 0.6}s`,
                      }}>
                        {["🎉","⭐","✨","🎊","💰","🏆","🌟","💎"][i % 8]}
                      </span>
                    ))}
                  </div>
                )}

                <div className="goal-header">
                  <h3 className="goal-name">
                    {isCompleted && <span>🏆 </span>}
                    {goal.name}
                  </h3>
                  <div className="goal-header-actions">
                    <button onClick={() => setEditingGoalId(goal.id)} className="goal-edit" title="Editar">✎</button>
                    <button onClick={() => handleDeleteGoal(goal.id)} className="goal-delete" title="Eliminar">×</button>
                  </div>
                </div>

                <AnimatedProgressBar progress={progress} isCompleted={isCompleted} isOverdue={isOverdue} />

                <div className="goal-stats">
                  <div>
                    <span className="goal-amount">
                      <AnimatedValue value={goal.saved} />
                    </span>
                    <span className="goal-target"> / {formatCurrency(goal.target, { decimals: 2 })}</span>
                  </div>
                  <div className="goal-percentage" style={{ color: isOver ? "var(--success)" : undefined }}>
                    {progress.toFixed(0)}%
                    {isOver && " 🎯"}
                  </div>
                </div>

                {/* Excedido */}
                {isOver && (
                  <div style={{
                    background: "rgba(107,155,107,0.1)", border: "1px solid rgba(107,155,107,0.25)",
                    borderRadius: "8px", padding: "8px 12px", marginBottom: "10px",
                    fontSize: "12px", color: "var(--success)", fontWeight: 600, textAlign: "center",
                  }}>
                    🎉 Meta superada em {formatCurrency(overAmount, { decimals: 2 })}!
                  </div>
                )}

                <div className="goal-deadline" style={{
                  color: isOverdue ? "var(--error)" : isCompleted ? "var(--success)" : "var(--beige-700)",
                }}>
                  {isCompleted
                    ? (isOver ? "✓ Meta superada! Continua a poupar 💪" : "✓ Meta atingida! Parabéns! 🎉")
                    : isOverdue ? `⚠ Prazo expirou há ${Math.abs(daysLeft)} dias`
                    : `${daysLeft} dias restantes`}
                </div>

                {/* Falta / Por mês */}
                {!isCompleted && remaining > 0 && (
                  <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
                    <div style={{ flex: 1, background: "var(--beige-50)", borderRadius: "6px", padding: "8px", border: "1px solid var(--beige-200)", textAlign: "center" }}>
                      <div style={{ fontSize: "10px", color: "var(--beige-700)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Falta</div>
                      <div style={{ fontSize: "15px", fontFamily: "var(--font-serif)", color: "var(--burgundy-700)" }}>{formatCurrency(remaining, { decimals: 0 })}</div>
                    </div>
                    {monthlyNeeded && (
                      <div style={{ flex: 1, background: "var(--beige-50)", borderRadius: "6px", padding: "8px", border: "1px solid var(--beige-200)", textAlign: "center" }}>
                        <div style={{ fontSize: "10px", color: "var(--beige-700)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Por mês</div>
                        <div style={{ fontSize: "15px", fontFamily: "var(--font-serif)", color: "var(--burgundy-700)" }}>{formatCurrency(monthlyNeeded, { decimals: 0 })}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Botões — sempre visíveis para permitir adicionar além da meta */}
                <div className="goal-actions">
                  <button onClick={() => handleUpdateSaved(goal.id, 5)}   className="btn btn-secondary btn-small">+{formatCurrency(5, { decimals: 0 })}</button>
                  <button onClick={() => handleUpdateSaved(goal.id, 10)}  className="btn btn-secondary btn-small">+{formatCurrency(10, { decimals: 0 })}</button>
                  <button onClick={() => handleUpdateSaved(goal.id, 20)}  className="btn btn-secondary btn-small">+{formatCurrency(20, { decimals: 0 })}</button>
                  <button onClick={() => handleCustomAmount(goal.id)}     className="btn btn-primary btn-small">Outro…</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingGoal && (
        <GoalEditModal
          goal={editingGoal}
          onSave={updated => handleEditGoal(editingGoal.id, updated)}
          onCancel={() => setEditingGoalId(null)}
        />
      )}
    </section>
  );
};

export default SavingsGoals;