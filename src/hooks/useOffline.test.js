import { act, render, screen } from "@testing-library/react";
import { subscribeToConnection } from "../helpers";
import useOffline from "./useOffline";

jest.mock("../helpers", () => ({ subscribeToConnection: jest.fn() }));

const Probe = () => <span>{useOffline() ? "sin conexión" : "en línea"}</span>;

const mountProbe = () => {
  subscribeToConnection.mockReturnValue(() => {});
  render(<Probe />);
  const [emitConnection] = subscribeToConnection.mock.calls[0];
  return emitConnection;
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("avisa solo si la conexión no llega dentro del margen", () => {
  mountProbe();

  act(() => jest.advanceTimersByTime(2900));
  expect(screen.getByText("en línea")).toBeInTheDocument();

  act(() => jest.advanceTimersByTime(200));
  expect(screen.getByText("sin conexión")).toBeInTheDocument();
});

test("un corte breve no muestra el aviso y al volver se quita", () => {
  const emitConnection = mountProbe();

  act(() => emitConnection(true));
  act(() => emitConnection(false));
  act(() => jest.advanceTimersByTime(1000));
  act(() => emitConnection(true));
  act(() => jest.advanceTimersByTime(5000));
  expect(screen.getByText("en línea")).toBeInTheDocument();

  act(() => emitConnection(false));
  act(() => jest.advanceTimersByTime(3100));
  expect(screen.getByText("sin conexión")).toBeInTheDocument();

  act(() => emitConnection(true));
  expect(screen.getByText("en línea")).toBeInTheDocument();
});
