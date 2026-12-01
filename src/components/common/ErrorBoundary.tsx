import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { createDiagnosticRef, logSafeDiagnostic } from '../../utils/diagnostics';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  diagnosticRef: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      diagnosticRef: '',
    };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
      diagnosticRef: createDiagnosticRef(),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const refId = this.state.diagnosticRef || createDiagnosticRef();
    logSafeDiagnostic('React render boundary caught exception', error, refId);
    if (info?.componentStack) {
      logSafeDiagnostic('Component render context', info.componentStack, refId);
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, diagnosticRef: '' });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="min-h-screen bg-[#FAF8F3] text-[#24211F] flex items-center justify-center px-4 py-12"
        >
          <section className="max-w-lg w-full bg-white border border-[#E8E1D8] p-8 sm:p-10 text-center shadow-sm">
            <div className="w-12 h-12 mx-auto mb-5 border border-[#C5A46D]/60 bg-[#FAF8F3] flex items-center justify-center text-[#C5A46D]">
              <ShieldAlert className="w-5 h-5" />
            </div>

            <p className="text-[11px] uppercase tracking-[0.28em] text-[#C5A46D] font-semibold mb-2">
              NAFASAT
            </p>

            <h1 className="font-serif text-2xl sm:text-3xl text-[#24211F] font-medium mb-3">
              Nafasat is temporarily unavailable
            </h1>

            <p className="text-sm text-[#77716A] leading-relaxed mb-6">
              An unexpected display issue interrupted the boutique view. Please retry or reload the page. No order or account data was changed.
            </p>

            <p
              data-testid="diagnostic-ref"
              className="text-xs text-[#77716A] font-mono tabular-nums mb-7"
            >
              Diagnostic Reference: {this.state.diagnosticRef}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleRetry}
                className="px-6 py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition inline-flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>

              <button
                type="button"
                onClick={this.handleReload}
                className="px-6 py-3 bg-white border border-[#E8E1D8] text-[#24211F] text-xs uppercase tracking-[0.2em] font-semibold hover:border-[#C5A46D] transition"
              >
                Reload Page
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
