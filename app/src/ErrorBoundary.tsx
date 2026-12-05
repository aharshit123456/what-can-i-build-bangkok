import { Component, type ReactNode } from 'react';

/** Last line of defence: a render error shows a message and a way back, never a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="boot">
        <div>
          <p>Something broke while drawing this plot: {this.state.error.message}</p>
          <button onClick={() => { location.href = location.pathname; }}>Reload with the default plot</button>
        </div>
      </div>
    );
  }
}
