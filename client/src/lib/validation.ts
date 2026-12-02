export type FieldErrors<T extends string> = Partial<Record<T, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return 'Email is required';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email address';
}

// Mirrors the server: bcrypt only uses the first 72 bytes.
export function validateNewPassword(password: string): string | undefined {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (new TextEncoder().encode(password).length > 72) return 'Password is too long';
}

export function validateName(name: string): string | undefined {
  if (!name.trim()) return 'Name is required';
  if (name.trim().length > 50) return 'Name is too long';
}

export function fieldErrorsFrom<T extends string>(
  details: unknown,
  fields: readonly T[],
): FieldErrors<T> {
  if (!Array.isArray(details)) return {};
  const errors: FieldErrors<T> = {};
  for (const item of details as Array<{ path?: unknown; message?: unknown }>) {
    const field = fields.find((name) => name === item.path);
    if (field && typeof item.message === 'string') errors[field] ??= item.message;
  }
  return errors;
}
