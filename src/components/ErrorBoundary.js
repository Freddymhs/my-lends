import { Component } from "react";

const CONTAINER_STYLE = { padding: 24, textAlign: "center" };

// Sin antd a propósito: tiene que poder mostrarse aunque lo que falle sea la UI.
class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Error de render:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div role="alert" style={CONTAINER_STYLE}>
        <h1>Algo falló al mostrar la app</h1>
        <p>Recarga para volver a intentarlo.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Recargar
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
