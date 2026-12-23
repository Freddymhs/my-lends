import { useContext } from "react";
import { act, render, screen } from "@testing-library/react";
import { onAuthStateChanged } from "firebase/auth";
import { UserContext, UserProvider } from "./UserContext";

jest.mock("./firebase-config", () => ({ auth: {} }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: jest.fn() }));

const Probe = () => {
  const { user } = useContext(UserContext);
  return <span data-testid="uid">{user?.uid ?? "sin-usuario"}</span>;
};

const mountWithStorage = (stored) => {
  localStorage.setItem("user", stored);
  render(
    <UserProvider>
      <Probe />
    </UserProvider>
  );
  const [, emitAuth] = onAuthStateChanged.mock.calls[0];
  return emitAuth;
};

beforeEach(() => {
  onAuthStateChanged.mockReturnValue(() => {});
});

afterEach(() => localStorage.clear());

const STORED_USER = JSON.stringify({ uid: "u1", company: "ALFA" });

test("si Firebase no tiene sesión, descarta el perfil guardado", () => {
  const emitAuth = mountWithStorage(STORED_USER);
  expect(screen.getByTestId("uid")).toHaveTextContent("u1");

  act(() => emitAuth(null));

  expect(screen.getByTestId("uid")).toHaveTextContent("sin-usuario");
});

test("si la sesión es de otra cuenta, descarta el perfil guardado", () => {
  const emitAuth = mountWithStorage(STORED_USER);

  act(() => emitAuth({ uid: "u2" }));

  expect(screen.getByTestId("uid")).toHaveTextContent("sin-usuario");
});

test("con la sesión vigente conserva el perfil", () => {
  const emitAuth = mountWithStorage(STORED_USER);

  act(() => emitAuth({ uid: "u1" }));

  expect(screen.getByTestId("uid")).toHaveTextContent("u1");
});

test("un perfil guardado ilegible no rompe la app", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});

  mountWithStorage("{roto");

  expect(screen.getByTestId("uid")).toHaveTextContent("sin-usuario");
});
