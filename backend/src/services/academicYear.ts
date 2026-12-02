/** Academic year starts June 1 in America/Vancouver (e.g. "2026-2027"). */
export const getCurrentAcademicYear = (now: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Vancouver",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const startYear = month >= 6 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
};