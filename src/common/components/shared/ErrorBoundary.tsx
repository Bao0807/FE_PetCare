import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

function ErrorFallbackCard({ message }: { message?: string }) {
  return (
    <div className="min-h-screen bg-surface-subtle flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-surface-border bg-white p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Đã xảy ra lỗi hiển thị
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            Xin lỗi vì sự bất tiện này. Bạn có thể tải lại trang hoặc quay về Trang chủ PetCare.
          </p>
          {message && (
            <p className="rounded-xl border border-surface-border bg-surface-subtle px-3 py-2 font-mono text-xs text-ink-muted break-words">
              {message}
            </p>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-ink px-5 py-2 font-heading text-sm font-semibold text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Tải lại trang
          </button>
          <a
            href="/"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-surface-strong bg-white px-5 py-2 font-heading text-sm font-semibold text-ink hover:border-ink hover:bg-surface-subtle transition-colors"
          >
            <Home className="w-4 h-4" /> Về trang chủ
          </a>
        </div>
      </div>
    </div>
  );
}

export function RouteErrorFallback() {
  const error = useRouteError();
  let message = 'Đã xảy ra sự cố không mong muốn khi điều hướng trang.';
  if (isRouteErrorResponse(error)) {
    message = `${error.status} ${error.statusText}`.trim();
  } else if (error instanceof Error) {
    message = error.message;
  }
  return <ErrorFallbackCard message={message} />;
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra sự cố không mong muốn khi hiển thị trang.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[PetCare ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return <ErrorFallbackCard message={this.state.message} />;
  }
}
