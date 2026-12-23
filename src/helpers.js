import {
  goOffline,
  goOnline,
  onValue,
  push,
  ref,
  runTransaction,
  set,
  query,
  update,
} from "firebase/database";
import dayjs from "./utils/dayjs";
import { database } from "./firebase-config";
import { message } from "antd";
import { TOAST_STYLE } from "./utils/toastStyle";

const LEADS_REF = "/lends";
const USERS_REF = "/users";
const CONNECTION_REF = ".info/connected";
const MAX_COMMENT_LENGTH = 100;

const OFFLINE_MESSAGE =
  "Sin conexión a internet: el cambio NO se guardó. Inténtalo cuando vuelva.";
const WRITE_ERROR_MESSAGE = "No se pudo guardar el cambio. Inténtalo de nuevo.";
const SLOW_WRITE_MESSAGE =
  "La conexión no responde y el cambio aún no se guarda. No cierres la app.";
const SLOW_WRITE_KEY = "slow-write";
const SLOW_WRITE_MS = 8000;
const RECONNECT_WAIT_MS = 5000;

class OfflineError extends Error {}

const convertToArray = (obj) =>
  obj ? Object.entries(obj).map(([id, value]) => ({ id, ...value })) : [];

const handleDatabaseError = (operation) => (error) => {
  console.error(`Error en operación ${operation}:`, error);
  message.error({
    content:
      error instanceof OfflineError ? OFFLINE_MESSAGE : WRITE_ERROR_MESSAGE,
    duration: 6,
    style: TOAST_STYLE,
  });
  throw error;
};

export const subscribeToConnection = (callback) =>
  onValue(ref(database, CONNECTION_REF), (snapshot) =>
    callback(snapshot.val() === true)
  );

const isConnected = () =>
  new Promise((resolve) => {
    onValue(
      ref(database, CONNECTION_REF),
      (snapshot) => resolve(snapshot.val() === true),
      { onlyOnce: true }
    );
  });

const connectsWithin = (timeoutMs) =>
  new Promise((resolve) => {
    const unsubscribe = subscribeToConnection(
      (connected) => connected && resolve(true)
    );
    setTimeout(() => {
      unsubscribe();
      resolve(false);
    }, timeoutMs);
  });

// Sin conexión, el SDK encola la escritura en memoria y su promesa queda
// pendiente: si se cierra la app, el cambio se pierde sin aviso.
const assertConnected = async () => {
  if (await isConnected()) return;
  if (!navigator.onLine) throw new OfflineError(OFFLINE_MESSAGE);

  // Tras un corte, el SDK espera hasta 5 minutos entre intentos aunque internet
  // ya haya vuelto. Apagar y prender lo obliga a reconectar ahora.
  goOffline(database);
  goOnline(database);
  if (!(await connectsWithin(RECONNECT_WAIT_MS))) {
    throw new OfflineError(OFFLINE_MESSAGE);
  }
};

const warnWhileSlow = async (write) => {
  const timeoutId = setTimeout(
    () =>
      message.loading({
        key: SLOW_WRITE_KEY,
        content: SLOW_WRITE_MESSAGE,
        duration: 0,
        style: TOAST_STYLE,
      }),
    SLOW_WRITE_MS
  );
  try {
    await write;
  } finally {
    clearTimeout(timeoutId);
    message.destroy(SLOW_WRITE_KEY);
  }
};

export const addNewItemToDatabase = async (newItem) => {
  const leadsRef = ref(database, LEADS_REF);
  const itemToAdd = {
    ...newItem,
    date: newItem.date.format("DD-MM-YYYY HH:mm:ss"),
  };

  try {
    await assertConnected();
    await warnWhileSlow(push(leadsRef, itemToAdd));
    message.success({
      content: "El elemento ha sido añadido exitosamente.",
      duration: 4,
      style: {
        position: "fixed",
        top: 10,
        right: 10,
        zIndex: 1000, // Asegúrate de que el mensaje esté por encima de otros elementos
        padding: "10px",
        borderRadius: 4,
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)",
      },
    });
  } catch (error) {
    handleDatabaseError("addNewItemToDatabase")(error);
  }
};

export const getDataFromFirebase = (
  callback,
  onError,
  startDate,
  endDate,
  filterType
) => {
  const leadsQuery = query(ref(database, LEADS_REF));

  if (typeof callback !== "function") {
    console.error("getDataFromFirebase: callback debe ser una función");
    return () => {}; // Retorna una función vacía si no hay callback
  }

  const unsubscribe = onValue(
    leadsQuery,
    (snapshot) => {
      const data = snapshot.val();
      const rawLends = data
        ? Object.entries(data).map(([id, value]) => ({ id, ...value }))
        : [];

      const inDateRange = (item) => {
        if (!startDate || !endDate) return true;
        const itemDate = dayjs(item.date, "DD-MM-YYYY HH:mm:ss").toDate();
        return itemDate >= startDate && itemDate <= endDate;
      };

      const noStateFilterSelected =
        !filterType.notReturned &&
        !filterType.returned &&
        !filterType.deleted &&
        !filterType.wasReturned;

      const matchesStateFilter = (item) => {
        if (noStateFilterSelected) return true;
        const hasReturnedField = "returnedBy" in item;
        const isCurrentlyReturned = hasReturnedField && item.returned === true;
        const wasReturnedAndUndone = hasReturnedField && item.returned === false;
        const isDeleted = item.deleted === true && Boolean(item.deletedBy);
        const isUntouched = !hasReturnedField && !isDeleted;
        return (
          (filterType.notReturned && isUntouched) ||
          (filterType.returned && !isDeleted && isCurrentlyReturned) ||
          (filterType.wasReturned && !isDeleted && wasReturnedAndUndone) ||
          (filterType.deleted && isDeleted)
        );
      };

      // Reverse to show newest first (push IDs are roughly time-ordered).
      const lends = rawLends.filter(inDateRange).filter(matchesStateFilter).reverse();

      callback(lends);
    },
    (error) => {
      onError(error);
    }
  );

  return unsubscribe;
};

export const getUsersInFirebase = (callback, onError) => {
  const usersRef = ref(database, USERS_REF);

  return onValue(
    usersRef,
    (snapshot) => {
      const users = convertToArray(snapshot.val());
      callback(users);
    },
    (error) => {
      onError(error);
    }
  );
};

export const uploadDataToFirebase = async (data) => {
  const leadsRef = ref(database, LEADS_REF);

  try {
    await set(leadsRef, data);
  } catch (error) {
    handleDatabaseError("uploadDataToFirebase")(error);
  }
};

export const deleteItemFromDatabase = async (item) => {
  const { id, returned, ...itemUpdated } = item;
  const leadRef = ref(database, `${LEADS_REF}/${id}`);

  try {
    itemUpdated.deleted = true;

    await set(leadRef, { ...itemUpdated });
    message.success({
      content: "El item ha sido borrado exitosamente.",
      duration: 4,
      style: {
        position: "fixed",
        top: 10,
        right: 10,
        zIndex: 1000,
        padding: "10px",
        borderRadius: 4,
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)",
      },
    });
  } catch (error) {
    handleDatabaseError("deleteItemFromDatabase")(error);
  }
};

export const changeStateOfItemInDatabase = async (
  item,
  { uid: responsibleUid, displayName, comment },
  typeChange
) => {
  const leadRef = ref(database, `${LEADS_REF}/${item.id}`);
  const commentText = comment.trim().slice(0, MAX_COMMENT_LENGTH) || "✉️";
  const historyLine = `(${dayjs().format("HH:mm")})${displayName}: ${commentText}`;

  const changesByType = {
    returned: { returned: !item.returned, returnedBy: responsibleUid || null },
    deleted: { deleted: true, deletedBy: responsibleUid || null },
  };

  try {
    await assertConnected();
    // Transacción y no set(): `item` es la copia de cuando se abrió el diálogo
    // y escribirla entera borra lo que otra persona cambió mientras tanto.
    await warnWhileSlow(
      runTransaction(
        leadRef,
        (current) =>
          current && {
            ...current,
            ...changesByType[typeChange],
            comment: `${current.comment ?? ""} \n ${historyLine}`,
          }
      )
    );

    message.success({
      content: "Estado del item ha sido cambiado exitosamente.",
      duration: 4,
      style: {
        position: "fixed",
        top: 10,
        right: 10,
        zIndex: 1000,
        padding: "10px",
        borderRadius: 4,
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)",
      },
    });
  } catch (error) {
    handleDatabaseError("changeStateOfItemInDatabase")(error);
  }
};

export const changeNumberOfColumnsInDatabase = async (
  numberOfColumns,
  user
) => {
  const { uid } = user || {};
  const userRef = ref(database, `${USERS_REF}/${uid}`);

  try {
    await update(userRef, {
      numberOfColumns: numberOfColumns === 2 ? 1 : 2,
    });
  } catch (error) {
    handleDatabaseError("changeNumberOfColumnsInDatabase")(error);
  }
};
