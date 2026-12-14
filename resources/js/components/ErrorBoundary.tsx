import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error?: Error;
}

export default class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        // eslint-disable-next-line no-console
        console.error('[ErrorBoundary] Erro não capturado:', error, errorInfo.componentStack);
    }

    render() {
        if (this.state.hasError) {
            const fallback = this.props.fallback ?? (
                <div className="flex min-h-screen flex-col items-center justify-center p-6 text-slate-900">
                    <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-slate-50 p-8 shadow-xl text-center">
                        <AlertCircle className="mx-auto mb-4 h-10 w-10 text-rose-600" />
                        <h2 className="text-lg font-semibold text-slate-900 mb-2">
                            Ocorreu um erro ao renderizar a página
                        </h2>
                        <p className="text-sm text-slate-600 mb-6">
                            {this.state.error?.message ?? 'Erro desconhecido.'}
                        </p>
                        <button
                            onClick={() => {
                                this.setState({ hasError: false, error: undefined });
                                window.location.reload();
                            }}
                            className="px-4 py-2 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:bg-violet-800 transition"
                        >
                            Recarregar página
                        </button>
                    </div>
                </div>
            );
            return <>{fallback}</>;
        }
        return <>{this.props.children}</>;
    }
}
