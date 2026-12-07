import { useState, useRef, useEffect } from "react";

const SwipeableItem = ({ children, onRemove, confirmMessage }) => {
  const startX = useRef(null);
  const currentX = useRef(0);
  const [offset, setOffset] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const THRESHOLD = 80;

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const triggerRemove = () => {
    if (confirmMessage && !window.confirm(confirmMessage)) {
      setOffset(0);
      return;
    }
    setLeaving(true);
    setTimeout(onRemove, 300);
  };

  const onTouchStart = (e) => {
    startX.current = e.touches[0].clientX;
  };

  const onTouchMove = (e) => {
    if (startX.current === null) return;
    const dx = e.touches[0].clientX - startX.current;
    if (dx > 0) return;
    currentX.current = dx;
    setOffset(Math.max(dx, -120));
  };

  const onTouchEnd = () => {
    if (Math.abs(currentX.current) >= THRESHOLD) {
      triggerRemove();
    } else {
      setOffset(0);
    }
    startX.current = null;
    currentX.current = 0;
  };

  const outerStyle = {
    opacity: leaving ? 0 : mounted ? 1 : 0,
    transform: leaving
      ? "translateX(-40px) scaleY(0.85)"
      : mounted ? "translateX(0)" : "translateX(24px)",
    maxHeight: leaving ? "0px" : "160px",
    overflow: "hidden",
    transition: leaving
      ? "opacity 0.28s ease, transform 0.28s ease, max-height 0.3s ease"
      : "opacity 0.25s ease, transform 0.25s ease",
    marginBottom: leaving ? "0px" : "8px",
  };

  const innerStyle = {
    transform: `translateX(${offset}px)`,
    transition: startX.current ? "none" : "transform 0.3s cubic-bezier(0.34, 1.2, 0.64, 1)",
    position: "relative",
    zIndex: 1,
  };

  const swipeBackground = (
    <div style={{
      position: "absolute",
      inset: 0,
      background: "var(--error)",
      borderRadius: "8px",
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-end",
      paddingRight: "20px",
      opacity: Math.min(Math.abs(offset) / THRESHOLD, 1),
    }}>
      <span style={{ color: "white", fontSize: "20px" }}>🗑</span>
    </div>
  );

  return (
    <div style={{ ...outerStyle, position: "relative" }}>
      {swipeBackground}
      <div
        style={innerStyle}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {children(triggerRemove)}
      </div>
    </div>
  );
};

export default SwipeableItem;
