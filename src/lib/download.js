/** Descarrega conteúdo como ficheiro no browser e liberta o URL temporário. */
export const downloadFile = (content, filename, type) => {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

export const downloadJSON = (data, filename) =>
  downloadFile(JSON.stringify(data, null, 2), filename, "application/json");
