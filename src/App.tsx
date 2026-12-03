import { RouterProvider } from 'react-router-dom';
import AppProviders from '@/admin/contexts/AppProviders';
import { router } from '@/admin/routes';

export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
