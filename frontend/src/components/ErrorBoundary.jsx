import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error(error, info);
  }

  render() {
    if (this.state.failed) {
      return (
        <div>
          <h1 className="page-title">Something went wrong</h1>
          <p className="muted">This page ran into a problem. Please try again.</p>
          <button className="btn" onClick={() => window.location.assign('/')}>
            Back to home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}