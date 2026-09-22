// Sin dependencias de servidor: se usa también en el navegador.
export const CATEGORIES = [
  { id: "ai", label: "AI" },
  { id: "saas", label: "SaaS" },
  { id: "ecommerce", label: "E-commerce" },
  { id: "local", label: "Local business" },
  { id: "creator", label: "Creator" },
  { id: "agency", label: "Agency & services" },
  { id: "other", label: "Other" },
] as const;
export const catLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? "Other";
