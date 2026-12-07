/**
 * Campo para valores monetários: aceita vírgula ou ponto, não força "0"
 * e abre o teclado numérico com decimais no telemóvel.
 * `value` é texto (o que o utilizador escreveu); converte com parseMoney ao guardar.
 */
const MoneyInput = ({ value, onChange, allowNegative = false, className = "form-input", ...rest }) => {
  const handleChange = (e) => {
    const allowed = allowNegative ? /[^\d.,-]/g : /[^\d.,]/g;
    let text = e.target.value.replace(allowed, "");
    if (allowNegative) text = text.replace(/(?!^)-/g, ""); // só um "-" no início
    onChange(text);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={value ?? ""}
      onChange={handleChange}
      className={className}
      {...rest}
    />
  );
};

export default MoneyInput;
