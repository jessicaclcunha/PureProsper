import { useState } from "react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "transactions", label: "Transações" },
  { id: "analysis", label: "Análise" },
  { id: "goals", label: "Metas" },
  { id: "categories", label: "Categorias" },
];

const Header = ({ view, setView, userEmail }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleNavClick = (newView) => {
    setView(newView);
    setIsMenuOpen(false);
  };

  const initials = userEmail ? userEmail[0].toUpperCase() : "?";

  return (
    <header className="main-header">
      <div className="header-content">
        <div className="logo-section">
          <img src="/logo.png" alt="PureProsper" style={{ width: 26, height: 26 }} />
          <div className="logo-text-block">
            <h1>PureProsper</h1>
            <span className="tagline">Gestão de Finanças Pessoal</span>
          </div>
        </div>

        <nav className={`main-nav ${isMenuOpen ? "open" : ""}`}>
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`nav-link ${view === item.id ? "active" : ""}`}
              aria-current={view === item.id ? "page" : undefined}
            >
              <span className="nav-text">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <button
            onClick={() => handleNavClick("account")}
            className={`account-avatar-btn ${view === "account" ? "active" : ""}`}
            aria-label="Minha conta"
            title="Minha conta"
          >
            <span className="nav-user-avatar">{initials}</span>
          </button>

          <button
            className="hamburger-btn"
            onClick={() => setIsMenuOpen(o => !o)}
            aria-label="Menu"
            aria-expanded={isMenuOpen}
          >
            <span className={`hamburger-line ${isMenuOpen ? "open" : ""}`}></span>
            <span className={`hamburger-line ${isMenuOpen ? "open" : ""}`}></span>
            <span className={`hamburger-line ${isMenuOpen ? "open" : ""}`}></span>
          </button>
        </div>
      </div>

      {isMenuOpen && <div className="nav-overlay" onClick={() => setIsMenuOpen(false)} />}
    </header>
  );
};

export default Header;
