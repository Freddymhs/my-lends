import { render, screen } from "@testing-library/react";
import ErrorBoundary from "./ErrorBoundary";

const Broken = () => {
  throw new Error("registro inesperado");
};

test("un error de render muestra un aviso en vez de una pantalla en blanco", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});

  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>
  );

  expect(screen.getByText("Algo falló al mostrar la app")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Recargar" })).toBeInTheDocument();
});
