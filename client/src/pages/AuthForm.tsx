import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { toApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/TextField';
import { type FieldErrors, fieldErrorsFrom } from '../lib/validation';

export interface FieldConfig<T extends string> {
  name: T;
  label: string;
  type: 'text' | 'email' | 'password';
  autoComplete: string;
  validate: (value: string) => string | undefined;
}

interface AuthFormProps<T extends string> {
  fields: FieldConfig<T>[];
  submitLabel: string;
  pendingLabel: string;
  onSubmit: (values: Record<T, string>) => Promise<void>;
  mapError?: (code: string) => { field?: T; message: string } | undefined;
  footer: { text: string; linkLabel: string; to: string };
}

export function AuthForm<T extends string>({
  fields,
  submitLabel,
  pendingLabel,
  onSubmit,
  mapError,
  footer,
}: AuthFormProps<T>) {
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState(
    () => Object.fromEntries(fields.map((field) => [field.name, ''])) as Record<T, string>,
  );
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [formError, setFormError] = useState<ReactNode>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);

  const validate = (next: Record<T, string>) => {
    const result: FieldErrors<T> = {};
    for (const field of fields) {
      const error = field.validate(next[field.name]);
      if (error) result[field.name] = error;
    }
    return result;
  };

  const update = (name: T, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    if (submitted) setErrors(validate(next));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setFormError(null);
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setPending(true);
    try {
      await onSubmit(values);
      const from = (location.state as { from?: string } | null)?.from;
      void navigate(from && from.startsWith('/chat') ? from : '/chat', { replace: true });
    } catch (err) {
      const error = toApiError(err);
      const mapped = mapError?.(error.code);
      if (mapped?.field) setErrors({ [mapped.field]: mapped.message } as FieldErrors<T>);
      else if (mapped) setFormError(mapped.message);
      else if (error.code === 'VALIDATION_ERROR') {
        setErrors(
          fieldErrorsFrom(
            error.details,
            fields.map((field) => field.name),
          ),
        );
      } else setFormError(error.message);
      setPending(false);
    }
  };

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-5">
      {fields.map((field) => (
        <TextField
          key={field.name}
          name={field.name}
          label={field.label}
          type={field.type}
          autoComplete={field.autoComplete}
          value={values[field.name]}
          onChange={(event) => update(field.name, event.target.value)}
          error={errors[field.name]}
          disabled={pending}
        />
      ))}

      {formError && (
        <p
          role="alert"
          className="m-0 bg-surface px-4 py-3 text-[15px] text-fg shadow-[inset_0_0_0_1px_var(--color-flame)]"
        >
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 pt-1">
        <Button type="submit" disabled={pending} aria-busy={pending} className="text-[15px]">
          {pending ? pendingLabel : submitLabel}
        </Button>
        <p className="m-0 text-[15px] text-fg-dim">
          {footer.text}{' '}
          <Link
            to={footer.to}
            className="text-fg underline decoration-flame underline-offset-4 hover:text-flame"
          >
            {footer.linkLabel}
          </Link>
        </p>
      </div>
    </form>
  );
}
