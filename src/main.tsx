import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/500.css';
import '@fontsource/source-serif-4/600.css';
import '@fontsource/source-serif-4/700.css';
import { ErrorBoundary } from '@common/components';
import { createAnalyticsSync } from '@lib/googleAnalytics';
import { Providers } from './app/Providers';
import { router } from './app/router';
import './index.css';

if (import.meta.env.PROD && import.meta.env.VITE_USE_MOCK !== 'true') {
  const syncAnalytics = createAnalyticsSync(
    window,
    import.meta.env.VITE_GA4_MEASUREMENT_ID,
    import.meta.env.VITE_SITE_URL,
  );
  if (syncAnalytics) {
    syncAnalytics();
    router.subscribe(syncAnalytics);
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Providers>
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </Providers>
    </ErrorBoundary>
  </StrictMode>
);
