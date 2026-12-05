export const isOwnProofUrl = (url: unknown, userId: string, supabaseUrl: string): boolean => {
  if (typeof url !== "string") return false;
  if (url.includes("..") || url.includes("?") || url.includes("#") || url.includes("\\") || url.includes("%")) {
    return false;
  }
  const prefix = `${new URL(supabaseUrl).origin}/storage/v1/object/public/payment_proofs/${userId}/`;
  return url.startsWith(prefix);
};