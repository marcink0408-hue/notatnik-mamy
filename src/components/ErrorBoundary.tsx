// Notatnik Mamy – Error Boundary (components/ErrorBoundary.tsx).
// Łapie błędy renderowania w trasach i pokazuje komunikat po polsku z przyciskiem powrotu.

import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[ErrorBoundary] Złapano błąd:", error, errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
          <div className="rounded-2xl border border-[#ef4444]/30 bg-[#2a1f1f]/40 p-8 max-w-lg">
            <h2 className="text-[#ef4444] font-bold text-lg mb-2">Wystąpił błąd w aplikacji</h2>
            <p className="text-[#eaeaea] text-sm mb-4">{this.state.error?.message || "Nieznany błąd"}</p>
            <button
              onClick={() => { window.location.hash = "#/"; this.setState({ hasError: false, error: null }); }}
              className="w-full py-3 rounded-xl border border-[#e61e1e] text-[#e61e1e] font-bold hover:bg-[#e61e1e] hover:text-white transition-colors"
            >
              Wróć do pulpitu
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}