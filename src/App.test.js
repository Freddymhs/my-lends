import { render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("./firebase-config", () => ({ auth: {}, database: {} }));
jest.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {},
  signInWithPopup: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
  onAuthStateChanged: () => () => {},
}));
jest.mock("firebase/database", () => ({}));

test("sin sesión, /lends redirige al login", () => {
  window.history.pushState({}, "", "/lends");
  render(<App />);

  expect(
    screen.getByRole("button", { name: /iniciar sesión en google/i })
  ).toBeInTheDocument();
  expect(window.location.pathname).toBe("/");
});
