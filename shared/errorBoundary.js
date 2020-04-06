import React from 'react';

export function FaultCard({ appId, appTitle, message, onRetry }) {
  const label = appTitle || appId || 'module';
  return (
    <section
      className="mf-fault-card"
      role="alert"
      data-testid={`fault-boundary-${appId || 'unknown'}`}
    >
      <h2 className="mf-fault-card__title">Unable to render {label}</h2>
      <p className="mf-fault-card__detail">
        {message || 'An unexpected runtime error occurred inside this micro-app.'}
      </p>
      {typeof onRetry === 'function' && (
        <button
          type="button"
          className="mf-fault-card__retry"
          onClick={onRetry}
        >
          Retry module
        </button>
      )}
    </section>
  );
}

export class MicroAppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: ''
    };
    this.handleRetry = this.handleRetry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error && error.message ? String(error.message) : 'Unexpected micro-app error'
    };
  }

  componentDidCatch(error, info) {
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, info);
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry() {
    if (typeof this.props.onRetry === 'function') {
      this.props.onRetry();
    }
    this.setState({ hasError: false, errorMessage: '' });
  }

  render() {
    if (this.state.hasError) {
      return (
        <FaultCard
          appId={this.props.appId}
          appTitle={this.props.appTitle}
          message={this.state.errorMessage}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
