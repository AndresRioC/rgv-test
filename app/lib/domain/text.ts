import { Refused } from "./errors";

/** A required, trimmed text field no longer than the column allows. */
export function requireText(value: unknown, label: string, maxLength = 200): string {
  if (typeof value !== "string" || value.trim() === "") throw new Refused(`${label} is required.`);
  if (value.trim().length > maxLength) {
    throw new Refused(`${label} must be at most ${maxLength} characters.`);
  }
  return value.trim();
}
