import { Alert } from "antd";

const OfflineAlert = ({ hasLoans }) => (
  <Alert
    banner
    type="warning"
    message="Sin conexión a internet"
    description={
      hasLoans
        ? "Lo que ves puede estar desactualizado y no podrás guardar cambios."
        : "Tus préstamos aparecerán aquí cuando vuelva la conexión."
    }
  />
);

export default OfflineAlert;
