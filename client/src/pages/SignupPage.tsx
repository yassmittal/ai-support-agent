import { useAuth } from '../auth/auth-context';
import { validateEmail, validateName, validateNewPassword } from '../lib/validation';
import { AuthForm, type FieldConfig } from './AuthForm';
import { AuthLayout } from './AuthLayout';

const fields: FieldConfig<'name' | 'email' | 'password'>[] = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name', validate: validateName },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', validate: validateEmail },
  {
    name: 'password',
    label: 'Password · 8+ characters',
    type: 'password',
    autoComplete: 'new-password',
    validate: validateNewPassword,
  },
];

export function SignupPage() {
  const { signup } = useAuth();

  return (
    <AuthLayout
      heading={[
        { text: 'Got a' },
        { text: 'question?' },
        { text: 'Make an', dim: true },
        { text: 'account.', dim: true },
      ]}
      intro="Create an account to chat with Acme Assist. It takes ten seconds, and your conversations are saved for later."
    >
      <AuthForm
        fields={fields}
        submitLabel="Create account"
        pendingLabel="Creating account…"
        onSubmit={signup}
        mapError={(code) =>
          code === 'CONFLICT'
            ? { field: 'email', message: 'An account with this email already exists.' }
            : undefined
        }
        footer={{ text: 'Already have an account?', linkLabel: 'Sign in', to: '/login' }}
      />
    </AuthLayout>
  );
}
