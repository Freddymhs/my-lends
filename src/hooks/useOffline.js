import { useEffect, useState } from "react";
import { subscribeToConnection } from "../helpers";

// Al abrir la app la conexión tarda un momento: sin este margen, el aviso
// parpadearía en cada carga.
const OFFLINE_GRACE_MS = 3000;

const useOffline = () => {
  const [connected, setConnected] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => subscribeToConnection(setConnected), []);

  useEffect(() => {
    if (connected) {
      setIsOffline(false);
      return undefined;
    }
    const timeoutId = setTimeout(() => setIsOffline(true), OFFLINE_GRACE_MS);
    return () => clearTimeout(timeoutId);
  }, [connected]);

  return isOffline;
};

export default useOffline;
