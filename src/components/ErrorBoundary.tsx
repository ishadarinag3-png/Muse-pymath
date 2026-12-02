import { Component, type ReactNode } from "react";

/**
 * App-level error boundary (the bundle's `zx`): on a render crash it
 * shows "The academy could not load" with a Reload button.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-page">
          <h1>The academy could not load</h1>
          <p>Something went wrong while loading the page. Try reloading.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
