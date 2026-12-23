import { render, screen } from "@testing-library/react";
import { UserContext } from "../../UserContext";
import LendsList from "./LendsList";

jest.mock("../../firebase-config", () => ({ auth: {} }));
jest.mock("firebase/auth", () => ({}));

const LOANS = [
  { id: "roto", name: "sin cantidad", toCompany: "BETA" },
  { id: "sano", name: "taladro", quantity: 2, toCompany: "BETA" },
];

test("un préstamo sin cantidad no impide ver los demás", () => {
  render(
    <UserContext.Provider value={{ user: { numberOfColumns: 2 } }}>
      <LendsList
        data={LOANS}
        allUsersInFirebase={[]}
        showLeadingActions={false}
        showTrailingActions={false}
      />
    </UserContext.Provider>
  );

  expect(screen.getByText("sin cantidad")).toBeInTheDocument();
  expect(screen.getByText("[?]")).toBeInTheDocument();
  expect(screen.getByText("[2]")).toBeInTheDocument();
});
