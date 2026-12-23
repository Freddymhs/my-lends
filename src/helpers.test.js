import { message } from "antd";
import { goOnline, onValue, push, runTransaction } from "firebase/database";
import { addNewItemToDatabase, changeStateOfItemInDatabase } from "./helpers";
import dayjs from "./utils/dayjs";

jest.mock("./firebase-config", () => ({ database: {} }));
jest.mock("firebase/database", () => ({
  goOffline: jest.fn(),
  goOnline: jest.fn(),
  onValue: jest.fn(),
  push: jest.fn(),
  query: jest.fn(),
  ref: (_, path) => path,
  runTransaction: jest.fn(),
  set: jest.fn(),
  update: jest.fn(),
}));

const setConnected = (connected) =>
  onValue.mockImplementation((_, callback) => {
    callback({ val: () => connected });
    return () => {};
  });
const setBrowserOnline = (online) =>
  jest.spyOn(navigator, "onLine", "get").mockReturnValue(online);

const newLoan = { name: "taladro", quantity: 1, date: dayjs() };
const storedLoan = { id: "x1", name: "taladro", quantity: 1 };
const actor = { uid: "u1", displayName: "Ana", comment: "ok" };

beforeEach(() => {
  jest.spyOn(message, "error").mockImplementation(() => {});
  jest.spyOn(message, "success").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  setBrowserOnline(true);
});

afterEach(() => jest.useRealTimers());

describe("escrituras", () => {
  test("sin conexión no encola el préstamo y avisa que no se guardó", async () => {
    setConnected(false);
    setBrowserOnline(false);

    await expect(addNewItemToDatabase(newLoan)).rejects.toThrow();

    expect(push).not.toHaveBeenCalled();
    expect(message.success).not.toHaveBeenCalled();
    expect(message.error.mock.calls[0][0].content).toMatch(/NO se guardó/);
  });

  test("sin conexión no encola un cambio de estado", async () => {
    setConnected(false);
    setBrowserOnline(false);

    await expect(
      changeStateOfItemInDatabase(storedLoan, actor, "deleted")
    ).rejects.toThrow();

    expect(runTransaction).not.toHaveBeenCalled();
  });

  test("si la base rechaza la escritura, avisa al usuario", async () => {
    setConnected(true);
    push.mockRejectedValue(new Error("PERMISSION_DENIED"));

    await expect(addNewItemToDatabase(newLoan)).rejects.toThrow();

    expect(message.error.mock.calls[0][0].content).toMatch(/No se pudo guardar/);
  });

  test("si internet ya volvió, reconecta y guarda en vez de rechazar", async () => {
    setConnected(false);
    goOnline.mockImplementation(() => setConnected(true));
    push.mockResolvedValue();

    await addNewItemToDatabase(newLoan);

    expect(push).toHaveBeenCalledTimes(1);
    expect(message.error).not.toHaveBeenCalled();
  });

  test("si la base no responde, avisa que el cambio sigue sin guardarse", async () => {
    jest.useFakeTimers();
    jest.spyOn(message, "loading").mockImplementation(() => {});
    setConnected(true);
    push.mockReturnValue(new Promise(() => {}));

    addNewItemToDatabase(newLoan);
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(7900);
    expect(message.loading).not.toHaveBeenCalled();

    jest.advanceTimersByTime(200);
    expect(message.loading.mock.calls[0][0].content).toMatch(/aún no se guarda/);
  });

  test("con conexión guarda y confirma", async () => {
    setConnected(true);
    push.mockResolvedValue();

    await addNewItemToDatabase(newLoan);

    expect(push).toHaveBeenCalledTimes(1);
    expect(message.success).toHaveBeenCalledTimes(1);
  });
});

describe("cambio de estado", () => {
  const applyChange = async (typeChange, inDatabase, comment = "ok") => {
    setConnected(true);
    await changeStateOfItemInDatabase(
      storedLoan,
      { ...actor, comment },
      typeChange
    );
    const [path, applyTo] = runTransaction.mock.calls[0];
    expect(path).toBe("/lends/x1");
    return applyTo(inDatabase);
  };

  test("borrar conserva la devolución que otra persona marcó mientras tanto", async () => {
    const result = await applyChange("deleted", {
      name: "taladro",
      returned: true,
      returnedBy: "u2",
      comment: "(09:00)Bruno: devuelto con caja",
    });

    expect(result).toMatchObject({
      name: "taladro",
      returned: true,
      returnedBy: "u2",
      deleted: true,
      deletedBy: "u1",
    });
    expect(result.comment).toContain("Bruno: devuelto con caja");
    expect(result.comment).toContain("Ana: ok");
  });

  test("marcar como regresado registra quién fue", async () => {
    const result = await applyChange("returned", { name: "taladro" });

    expect(result).toMatchObject({ returned: true, returnedBy: "u1" });
  });

  test("no recorta un comentario de 99 caracteres", async () => {
    const longComment = "a".repeat(99);

    const result = await applyChange("returned", {}, longComment);

    expect(result.comment).toContain(longComment);
  });
});
