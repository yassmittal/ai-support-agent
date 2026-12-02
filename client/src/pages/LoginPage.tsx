import { useAuth } from '../auth/auth-context';
import { validateEmail } from '../lib/validation';
import { AuthForm, type FieldConfig } from './AuthForm';
import { AuthLayout } from './AuthLayout';

const fields: FieldConfig<'email' | 'password'>[] = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', validate: validateEmail },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'current-password',
    validate: (value) => (value ? undefined : 'Password is required'),
  },
];

export function LoginPage() {
  const { login } = useAuth();

  return (
    <AuthLayout
      heading={[
        { text: 'Welcome' },
        { text: 'back.' },
        { text: 'Sign in to', dim: true },
        { text: 'Acme.', dim: true },
      ]}
      intro="Sign in to pick up where you left off. Your past conversations are saved."
    >
      <AuthForm
        fields={fields}
        submitLabel="Sign in"
        pendingLabel="Signing in…"
        onSubmit={login}
        mapError={(code) =>
          code === 'INVALID_CREDENTIALS' ? { message: 'Invalid email or password.' } : undefined
        }
        footer={{ text: 'New here?', linkLabel: 'Create an account', to: '/signup' }}
      />
    </AuthLayout>
  );
}
