import { Component, ErrorInfo, ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Changing this value (for example the route path) clears a previous error. */
  resetKey?: string;
  /** Inline message inside the page area instead of a full-screen one. */
  inline?: boolean;
};
type State = { failed: boolean };

/** Shows a friendly message instead of a blank white page if something crashes while rendering. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UniStay crashed:", error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: this.props.inline ? "50vh" : "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 8px", color: "#0b1f4d" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", color: "#556277" }}>This part of the page could not load. Please try again.</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => this.setState({ failed: false })}
              style={{ height: 48, padding: "0 24px", border: "1px solid #cbd5e1", borderRadius: 12, background: "#fff", color: "#0b1f4d", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{ height: 48, padding: "0 24px", border: 0, borderRadius: 12, background: "#f59e0b", color: "#0b1f4d", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
