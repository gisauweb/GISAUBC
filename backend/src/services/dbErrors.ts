const codeOf = (v: unknown): string | undefined => {
  if (typeof v !== "object" || v === null) return undefined;
  const code = (v as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
};

export const isUniqueViolation = (e: unknown): boolean => {
  if (codeOf(e) === "23505") return true;
  if (typeof e === "object" && e !== null && "cause" in e) {
    return codeOf((e as { cause: unknown }).cause) === "23505";
  }
  return false;
};