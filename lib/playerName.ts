// Name particles that belong to the surname that follows them ("El Khafi",
// "Ben Ali", "da Silva").
const PARTICLES = new Set([
  "el", "al", "ech", "es", "ed", "er", "ez", "et", "en", "ben", "bin", "ibn", "ait", "ou", "abou", "abu",
  "de", "da", "do", "dos", "das", "di", "del", "della", "van", "von", "der", "le", "la",
]);

const isParticle = (word: string) => PARTICLES.has(word.toLowerCase());
const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// API-Football sometimes sends a name the way a database sorted it rather
// than how it's written — all lowercase, with the particle pushed to the end
// ("ayoub khafi el" for Ayoub El Khafi) — plus stray tabs. Put it back in
// reading order with capitals, so it can be shown or shortened sensibly.
export function cleanPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return name.trim();

  // "khafi el" → "el khafi": a trailing particle goes back before the
  // surname (only with a given name in front, never "Le" or "Da" alone).
  if (parts.length >= 3 && isParticle(parts[parts.length - 1]) && !isParticle(parts[parts.length - 2])) {
    const particle = parts.pop()!;
    parts.splice(parts.length - 1, 0, particle);
  }

  const allLowercase = parts.every((p) => p === p.toLowerCase());
  return parts
    .map((part, i) => {
      if (part !== part.toLowerCase()) return part;
      // An all-lowercase name gets capitals throughout (Moroccan "El" is
      // written capitalised); in a mixed-case name only the first and last
      // words do, so "Diogo da Silva" keeps its lowercase "da".
      if (allLowercase || i === 0 || i === parts.length - 1) return capitalize(part);
      return part;
    })
    .join(" ");
}

// API-Football's player "name" field is inconsistent — some players get a
// short "known as" name (e.g. "R. Silva"), others their full birth name
// with multiple given/surnames (e.g. "Diogo Filipe Spencer Marques"). Trim
// the latter down to "first initial + last surname" so display length is
// consistent regardless of which form the API returned. A particle right
// before the last surname stays with it ("A. El Khafi", not "A. Khafi").
export function shortenPlayerName(name: string): string {
  const cleaned = cleanPlayerName(name);
  const parts = cleaned.split(" ");
  if (parts.length <= 2) return cleaned;

  let surnameStart = parts.length - 1;
  while (surnameStart > 1 && isParticle(parts[surnameStart - 1])) surnameStart -= 1;
  const initial = parts[0].endsWith(".") ? parts[0] : `${parts[0].charAt(0)}.`;
  return `${initial} ${parts.slice(surnameStart).join(" ")}`;
}
