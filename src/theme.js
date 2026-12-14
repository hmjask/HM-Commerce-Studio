try {
  const mode = localStorage.getItem("lalla-theme");
  if (mode === "dark" || (!mode && matchMedia("(prefers-color-scheme: dark)").matches))
    document.documentElement.dataset.mode = "dark";
} catch { /* Storage is optional. */ }

