export function formatUiDate(value: unknown, fallback = "-") {
  const date = value instanceof Date ? value : value && typeof (value as { toDate?: unknown }).toDate === "function" ? (value as { toDate: () => Date }).toDate() : new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return fallback;
  return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getFullYear()).slice(-2)}`;
}

export function formatUiDateTime(value: unknown, fallback = "-") {
  const date = value instanceof Date ? value : value && typeof (value as { toDate?: unknown }).toDate === "function" ? (value as { toDate: () => Date }).toDate() : new Date(String(value || ""));
  if (Number.isNaN(date.getTime())) return fallback;
  return `${formatUiDate(date, fallback)} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
