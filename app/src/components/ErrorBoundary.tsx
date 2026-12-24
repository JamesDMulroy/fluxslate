import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  name?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.name || 'App'}]`, error);
    console.error('Component stack:', errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-fp-bg" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
          <div className="text-center max-w-md px-6">
            <div className="text-xl font-semibold mb-2 text-red-400">
              {this.props.name ? `${this.props.name} crashed` : 'Something went wrong'}
            </div>
            <pre className="text-xs text-left whitespace-pre-wrap break-words p-3 rounded-lg bg-fp-bg-secondary text-fp-text-muted mb-4 max-h-48 overflow-auto">
              {this.state.error?.message}
            </pre>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-5 py-2 rounded-lg bg-fp-accent text-white text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Try Again
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-5 py-2 rounded-lg border border-fp-border text-fp-text-muted text-sm hover:bg-fp-bg-secondary transition-colors"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
