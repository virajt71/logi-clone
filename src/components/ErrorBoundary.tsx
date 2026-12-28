import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../i18n';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

/** Prevents a single unexpected render error from leaving the entire window blank. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ui] uncaught render error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <main style={{ padding: '2rem', color: '#E6E6E6', fontFamily: 'Outfit, sans-serif' }}>
        <h1 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>{t('Something went wrong')}</h1>
        <p style={{ opacity: 0.8, marginBottom: '1.25rem' }}>{this.state.error.message || t('An unexpected error occurred.')}</p>
        <button className="primary" onClick={() => window.location.reload()}>{t('Reload')}</button>
      </main>
    );
  }
}
