// What Config shows around each user besides the data itself: the initials in the avatar circle, the circle's tone
// and the counts in the header chips. Pure, so the screen only draws.

import type { Role } from "./types.ts";

export type AvatarTone = "orange" | "violet" | "green" | "blue";

// Words made of letters (any script) and digits; punctuation such as "[Teste]" brackets is dropped.
function words(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Two letters for the avatar: first and last word of the name, or the e-mail's local part when there is no name. */
export function initialsOf(name: string, email: string): string {
  const fromName = words(name);
  const parts = fromName.length > 0 ? fromName : words(email.split("@")[0] ?? "");
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase("pt-BR");
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase("pt-BR");
}

/** Admin orange, scrum master violet, a dev green or blue (picked from the id, so it never changes between visits). */
export function avatarTone(role: Role, id: string): AvatarTone {
  if (role === "admin") return "orange";
  if (role === "scrum_master") return "violet";
  let sum = 0;
  for (const ch of id) sum += ch.charCodeAt(0);
  return sum % 2 === 0 ? "green" : "blue";
}

export function configSummary(users: { mustResetPassword: boolean }[]): { total: number; needsReset: number } {
  return { total: users.length, needsReset: users.filter((u) => u.mustResetPassword).length };
}
