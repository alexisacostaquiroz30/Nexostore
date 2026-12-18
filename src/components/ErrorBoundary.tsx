import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Ocurrió un error inesperado al cargar los datos.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error?.includes('Missing or insufficient permissions')) {
        readable =
          'No tienes permiso para realizar esta acción o tu correo aún no está verificado.';
      } else if (parsed?.error?.includes('Quota exceeded')) {
        readable =
          'Se alcanzó el límite diario gratuito de la base de datos. Intenta nuevamente mañana.';
      }
    } catch {
      if (error?.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200 rounded-xl p-8 text-center">
            <h1 className="text-xl font-bold text-zinc-950 mb-2">Algo no salió bien</h1>
            <p className="text-sm text-zinc-600 mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-zinc-950 text-white text-sm font-medium rounded-lg hover:bg-zinc-800 transition-colors"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
