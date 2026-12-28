import { Component, type ErrorInfo, type ReactNode } from 'react';

import { ErrorState } from 'components/ErrorState';
import { t } from 'i18n';
import { reportUnexpectedError } from 'utils/async';

interface Props {
  children: ReactNode;
  /** Shown instead of the children; the default offers to try again. */
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
}

/**
 * Keeps the rest of the page when one part of it crashes: a chart, a widget
 * of somebody else. A whole page needs none, every route has ErrorPage.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    reportUnexpectedError(error);
    this.props.onError?.(error, errorInfo);
  }

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      this.props.fallback ?? (
        <ErrorState
          title={t('errors.generic.title')}
          description={t('errors.generic.description')}
          onRetry={() => this.setState({ hasError: false })}
        />
      )
    );
  }
}
