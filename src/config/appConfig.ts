export const APP_NAME = "NOTATNIK";
export const APP_SHORT_NAME = "NOTATNIK";
export const APP_DESCRIPTION = "Domowy panel finansowy – wydatki, przychody, rachunki, oszczędności, długi";

export const NAV_ITEMS = [
  { path: "/", label: "Pulpit", icon: "layout-dashboard" },
  { path: "/wydatki", label: "Wydatki", icon: "credit-card" },
  { path: "/paragony", label: "Paragony i dokumenty", icon: "file-text" },
  { path: "/rachunki", label: "Rachunki", icon: "receipt" },
  { path: "/import", label: "Import dokumentów", icon: "scan" },
  { path: "/archiwum", label: "Archiwum", icon: "archive" },
  { path: "/przychody", label: "Przychody", icon: "trending-up" },
  { path: "/bank", label: "Wyciąg bankowy", icon: "piggy-bank" },
  { path: "/oszczednosci", label: "Oszczędności", icon: "piggy-bank" },
  { path: "/dlugi", label: "Długi", icon: "minus-circle" },
  { path: "/analiza", label: "Analiza", icon: "bar-chart-2" },
  { path: "/kalendarz", label: "Kalendarz", icon: "calendar" },
  { path: "/gwarancje", label: "Gwarancje", icon: "shield-alert" },
  { path: "/umowy", label: "Umowy i kredyty", icon: "file-text" },
  { path: "/budzet", label: "Budżet", icon: "save" },
  { path: "/budzet-historia", label: "Historia budżetu", icon: "clock" },
  { path: "/zestawienia", label: "Zestawienia bankowe", icon: "bar-chart-2" },
  { path: "/transfer-rodzinny", label: "Transfer rodzinny", icon: "users" },
  { path: "/bank-audyt", label: "Audyt bankowy", icon: "alert-circle" },
  { path: "/bank-reguly", label: "Reguły bankowe", icon: "file-text" },
{ path: "/bank-audit-diagnostic", label: "Audyt danych bankowych", icon: "alert-circle" },
] as const;

export type NavItem = (typeof NAV_ITEMS)[number];

export const THEME = {
  bg: "#0a0a0a",
  surface: "#141414",
  surfaceHover: "#1e1e1e",
  border: "#2a2a2a",
  text: "#eaeaea",
  textDim: "#8a8a8a",
  accent: "#e61e1e",
  accentHover: "#b91515",
  success: "#22c55e",
  warning: "#f59e0b",
  error: "#ef4444",
} as const;