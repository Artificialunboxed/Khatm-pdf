import { act, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Field } from "@/components/Controls";
import { loadMode, useMode, night, tokens } from "@/theme/tokens";

afterEach(() => {
  act(() => loadMode("system"));
});
test("mounted fields change palette without losing custom layout or text", () => {
  loadMode("light");
  const screen = render(<Field value="Invoice" style={{ height: 60 }} />);
  const field = () =>
    StyleSheet.flatten(screen.getByDisplayValue("Invoice").props.style);
  for (const mode of ["light", "dark", "light"]) {
    act(() => loadMode(mode));
    const c = mode === "light" ? tokens.colors : night;
    expect(field()).toMatchObject({
      height: 60,
      backgroundColor: c.bgSurface,
      color: c.inkPrimary,
    });
  }
});
test("missing and invalid stored themes follow the device", () => {
  for (const input of [null, undefined, "invalid"]) {
    loadMode("dark");
    loadMode(input);
    expect(useMode.getState().mode).toBe("system");
  }
});
