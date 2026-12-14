import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'sonner';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function Providers({ children }: { children: ReactNode }) {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            classNames: {
              toast:
                'petcare-toast !rounded-xl !border !shadow-lg !font-sans !text-sm !font-medium',
              title: '!font-semibold !text-white',
              description: '!text-zinc-300',
              actionButton:
                '!bg-white !text-ink !font-semibold !rounded-full !px-3 !py-1 hover:!bg-zinc-200',
            },
          }}
        />
      </QueryClientProvider>
    </HelmetProvider>
  );
}
