import { Suspense, lazy } from 'react';
import { Navigate, RouterProvider, createBrowserRouter } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { ProtectedRoute, PublicOnlyRoute } from './auth/routes';
import { FullScreenLoader } from './components/ui/FullScreenLoader';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';

// Markdown rendering is only needed once signed in, so the chat bundle loads separately.
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })));

const router = createBrowserRouter([
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
    ],
  },
  {
    element: <ProtectedRoute />,
    // One optional-segment route, so /chat → /chat/:id keeps the same ChatPage (and its state).
    children: [
      {
        path: '/chat/:conversationId?',
        element: (
          <Suspense fallback={<FullScreenLoader />}>
            <ChatPage />
          </Suspense>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/chat" replace /> },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
