import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DashboardPage } from '../pages/dashboard';
import './styles/index.css';

const container = document.getElementById('root');

if (container === null) {
  throw new Error('Missing application root');
}

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <DashboardPage />
    </QueryClientProvider>
  </StrictMode>,
);
