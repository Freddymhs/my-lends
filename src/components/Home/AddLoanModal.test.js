import { useState } from "react";
import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import AddLoanModal from "./AddLoanModal";

jest.mock("../../firebase-config", () => ({
  auth: { currentUser: { uid: "u1" } },
}));

// Montar el modal de antd en jsdom es lento: con la máquina cargada pasa de 5 s.
jest.setTimeout(60000);
configure({ asyncUtilTimeout: 15000 });

const USERS = [
  { uid: "u1", displayName: "Ana", company: "ALFA" },
  { uid: "u2", displayName: "Bruno", company: "BETA" },
];

const Harness = ({ onCreate }) => {
  const [open, setOpen] = useState(false);
  return (
    <AddLoanModal
      open={open}
      setOpen={setOpen}
      onCreate={onCreate}
      users={USERS}
      company="ALFA"
      actualCompanyIs="ALFA"
    />
  );
};

const MAX_MICROTASKS = 2000;

const flushMicrotasksUntil = async (isDone, remaining = MAX_MICROTASKS) => {
  if (isDone() || remaining === 0) return;
  await Promise.resolve();
  await flushMicrotasksUntil(isDone, remaining - 1);
};

const fillLoan = async (name) => {
  fireEvent.click(screen.getByLabelText("plus"));
  fireEvent.change(await screen.findByLabelText("Nombre del artículo"), {
    target: { value: name },
  });
  fireEvent.mouseDown(screen.getByRole("combobox"));
  fireEvent.click(await screen.findByText("Bruno - BETA"));
};

const createLoan = async (name) => {
  await fillLoan(name);
  fireEvent.click(screen.getByText("Agregar"));
};

// Solo se congela Date: con los timers falsos completos, antd no termina de abrir.
const RealDate = Date;
const setNow = (iso) => {
  global.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [iso]));
    }
  };
};

afterEach(() => {
  global.Date = RealDate;
});

test("cada préstamo lleva la hora en que se crea, no la del anterior", async () => {
  const onCreate = jest.fn().mockResolvedValue();

  setNow("2026-12-20T10:00:00");
  render(<Harness onCreate={onCreate} />);
  await createLoan("uno");
  await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));

  setNow("2026-12-20T15:30:00");
  await createLoan("dos");
  await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(2));

  const [first, second] = onCreate.mock.calls.map(([loan]) =>
    loan.date.format("HH:mm")
  );
  expect([first, second]).toEqual(["10:00", "15:30"]);
});

test("un doble toque crea un solo préstamo", async () => {
  const onCreate = jest.fn(() => new Promise(() => {}));
  render(<Harness onCreate={onCreate} />);
  await fillLoan("taladro");
  const addButton = screen.getByRole("button", { name: "Agregar" });

  // Sin act(): el segundo toque llega antes de que React bloquee el botón.
  global.IS_REACT_ACT_ENVIRONMENT = false;
  addButton.click();
  await flushMicrotasksUntil(() => onCreate.mock.calls.length > 0);
  addButton.click();
  await flushMicrotasksUntil(() => onCreate.mock.calls.length > 1);
  global.IS_REACT_ACT_ENVIRONMENT = true;

  expect(onCreate).toHaveBeenCalledTimes(1);
});

test("si falla el guardado, el formulario conserva lo escrito", async () => {
  const onCreate = jest.fn().mockRejectedValue(new Error("sin conexión"));
  render(<Harness onCreate={onCreate} />);

  await createLoan("taladro");
  await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));

  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled()
  );
  expect(screen.getByLabelText("Nombre del artículo")).toHaveValue("taladro");
});
