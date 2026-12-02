import { type InputHTMLAttributes, useId } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function TextField({ label, error, id, ...props }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="eyebrow">
        {label}
      </label>
      <div className="field" data-invalid={Boolean(error)}>
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="h-12 w-full bg-transparent px-4 text-[16px] text-fg outline-none placeholder:text-fg-dim/70"
          {...props}
        />
      </div>
      {error && (
        <p id={errorId} className="text-[13px] text-flame">
          {error}
        </p>
      )}
    </div>
  );
}
