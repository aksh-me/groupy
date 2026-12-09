export const MAX_NAME_LENGTH = 100;

/** Returns the trimmed name, or throws a message that can be shown to the user. */
export function validateName(raw: string): string {
  const name = raw.trim();
  if (name.length === 0) throw new Error("Name can't be empty");
  // Count characters like the database does: an emoji is one character, not two.
  if ([...name].length > MAX_NAME_LENGTH) throw new Error(`Name must be ${MAX_NAME_LENGTH} characters or fewer`);
  return name;
}
