// The last line of defence against a blank screen. PageRouteBoundary already
// catches a page that fails, but it sits inside the providers (auth, schedule,
// notifications, announcements), the router and the toaster: an error in any of
// those used to unmount the whole site and leave an empty page. This wraps
// everything, so the worst case is a message with Reload. It uses no router,
// auth or theme context, since any of those may be what failed.
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { failed: boolean }

export default class RootErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // Lands in the bug-report diagnostics (src/lib/diagnostics.ts).
    console.error('The site failed to open', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main
        style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}
        className="bg-background text-foreground"
      >
        <div role="alert" style={{ maxWidth: 420, textAlign: 'center' }} className="space-y-4">
          <img src="/brand/summit-logo.png" alt="" width={72} height={72} style={{ margin: '0 auto' }} />
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-muted-foreground">
            The Summit site hit a problem while opening. Reloading usually fixes it. If it keeps happening, email
            contact@ehsacademics.org.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Reload page
            </button>
            <a href="/home" className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
              Go to Home
            </a>
          </div>
        </div>
      </main>
    );
  }
}
