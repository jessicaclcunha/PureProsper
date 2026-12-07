import { useState, useEffect, useRef } from "react";
import { useCurrency } from "../../contexts/CurrencyContext";

/** Valor monetário que anima suavemente entre o valor anterior e o novo. */
const AnimatedCounter = ({ value, showSign = false, decimals = 2 }) => {
  const { formatCurrency } = useCurrency();
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);
  const rafRef = useRef(null);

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
      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        prevRef.current = end;
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [value]);

  return <span>{formatCurrency(displayed, { decimals, showSign })}</span>;
};

export default AnimatedCounter;
