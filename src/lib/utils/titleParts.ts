/**
 * Her case-study titles are written "Name - Role" ("All Day I Dream About
 * Ball - Live Action Campaign"). The Producing grid and the case-study header
 * set the name and the role as two steps of the type scale without changing a
 * character: the separator is kept, so the text a reader or a screen reader
 * gets is exactly what she wrote.
 *
 * The split is at the FIRST " - " (a spaced hyphen, en dash or em dash), since
 * a role may itself hold a dash but no name of hers does. A title with no
 * spaced dash, or with nothing on one side of it, is all name.
 */
export type TitleParts = { name: string; separator: string; role: string };

export function titleParts(title: string): TitleParts {
  const match = /\s[-–—]\s/.exec(title);
  if (!match) return { name: title, separator: "", role: "" };
  const name = title.slice(0, match.index);
  const role = title.slice(match.index + match[0].length);
  // A dash with nothing on one side is not a name and a role: keep it whole.
  if (!name.trim() || !role.trim()) return { name: title, separator: "", role: "" };
  return { name, separator: match[0], role };
}
