import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { TappdLogo } from './TappdLogo';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error) {
        readable = `${parsed.operationType ? `${parsed.operationType.toUpperCase()}: ` : ''}${parsed.error}`;
      }
    } catch {
      // keep plain message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('Uncaught app error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#030305] text-[#f8fafc] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-[#090a0f] border border-[rgba(248,250,252,0.2)] p-7 space-y-5 shadow-[0_25px_60px_rgba(0,0,0,0.95)]">
            <TappdLogo size="sm" align="left" />
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-300 shrink-0 mt-0.5" strokeWidth={1.5} />
              <div className="space-y-1">
                <h1 className="text-base font-semibold text-[#f8fafc]">Connection or Sync Error</h1>
                <p className="text-xs text-[#b6bccb] leading-relaxed break-words">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#f8fafc] text-[#030305] font-semibold text-xs flex items-center justify-center gap-2 hover:bg-[#e2e8f0] transition-colors"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
              <span>Reload Wallet</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
