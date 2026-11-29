import { Component, ErrorInfo, ReactNode } from "react";

type Props = { children: ReactNode };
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

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 8px", color: "#0b1f4d" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", color: "#556277" }}>Please reload the page. If it keeps happening, message us on WhatsApp.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ height: 48, padding: "0 24px", border: 0, borderRadius: 12, background: "#f59e0b", color: "#0b1f4d", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
