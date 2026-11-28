export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export function formatBdt(poisha: number): string {
  const taka = poisha / 100;
  return `৳${Number.isInteger(taka) ? taka : taka.toFixed(2)}`;
}
