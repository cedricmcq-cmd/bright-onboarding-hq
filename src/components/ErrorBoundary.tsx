import { Component, type ReactNode } from 'react';

/** Shows a message instead of a blank page if a screen hits bad data. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('Screen crashed:', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" style={{ maxWidth: 560, margin: '40px auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>Something on this screen didn’t load</h2>
        <p className="small">The rest of the app is fine. Go back to Home, or reload. If it keeps happening, send Claude this message:</p>
        <code className="small" style={{ background: 'var(--paper)', padding: 12, borderRadius: 10, overflowWrap: 'anywhere' }}>{this.state.error.message}</code>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="btn primary" href="/">Go to Home</a>
          <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}
