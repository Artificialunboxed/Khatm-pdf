import { AccessibilityInfo, Animated } from "react-native";
import { act, render, fireEvent } from "@testing-library/react-native";
import { MotionProvider } from "@/components/Motion";
import { Action } from "@/components/Controls";

afterEach(() => {
  jest.restoreAllMocks();
});
test("press feedback follows OS motion preference without blocking actions", async () => {
  const setting = jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(true);
  const events = jest.spyOn(AccessibilityInfo, "addEventListener");
  const timing = jest.spyOn(Animated, "timing");
  const tap = jest.fn();
  const ui = render(
    <MotionProvider>
      <Action label="Continue" onPress={tap} />
    </MotionProvider>,
  );
  await act(async () => {
    await setting.mock.results[0].value;
  });
  const change = (
    events.mock.calls as unknown as [string, (v: boolean) => void][]
  ).find(([key]) => key === "reduceMotionChanged")![1];
  const button = ui.getByLabelText("Continue");
  fireEvent(button, "pressIn");
  expect(timing).not.toHaveBeenCalled();
  fireEvent(button, "pressOut");
  act(() => change(false));
  fireEvent(button, "pressIn");
  expect(timing).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ duration: 75, useNativeDriver: true }),
  );
  act(() => change(true));
  fireEvent(button, "pressOut");
  await act(async () => {
    fireEvent.press(button);
  });
  expect(tap).toHaveBeenCalledTimes(1);
});
