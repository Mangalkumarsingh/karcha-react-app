/**
 * Returns a clean, human-readable short display name.
 * Never returns a raw email address.
 */
export function getShortDisplayName(
  name?: string | null,
  email?: string | null
): string {
  if (name && !name.includes("@")) {
    const trimmed = name.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }

  if (email && email.includes("@")) {
    const localPart = email.split("@")[0] || "";
    const cleaned = localPart
      .replace(/[._-]+/g, " ")
      .replace(/\d+/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length > 0) {
      return cleaned
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ");
    }
  }

  return "Member";
}
