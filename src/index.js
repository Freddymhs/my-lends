import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import * as serviceWorkerRegistration from "./serviceWorkerRegistration";
import reportWebVitals from "./reportWebVitals";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

// Permite abrir la app sin internet. Para apagarlo, cambiar solo esta línea a
// unregister() y dejar skipWaiting en service-worker.js: sin él, las pestañas
// abiertas siguen con la versión guardada hasta cerrarse.
serviceWorkerRegistration.register({
  // Al volver a una versión anterior, su service worker no trae skipWaiting:
  // se le pide activarse para que recargar baste.
  onUpdate: ({ waiting }) => waiting?.postMessage({ type: "SKIP_WAITING" }),
});

// If you want to start measuring performance in your app, pass a function
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
