import {
  PanResponder,
  type PanResponderCallbacks,
  type PanResponderGestureState,
  type GestureResponderEvent,
} from "react-native";
import { render, act } from "@testing-library/react-native";
import { EditBlock } from "@/components/EditBlock";
import type { Overlay } from "@/engines/pdfEngine";

test("tap selects, double tap edits, drag and corner resize commit without editing", () => {
  const create = jest.spyOn(PanResponder, "create");
  const item: Overlay = {
    kind: "text",
    id: "a",
    text: "Invoice",
    fontSize: 18,
    color: "#000000",
    pageIndex: 0,
    xRatio: 0.1,
    yRatio: 0.1,
    wRatio: 0.4,
    hRatio: 0.1,
  };
  const select = jest.fn(),
    edit = jest.fn(),
    commit = jest.fn();
  render(
    <EditBlock
      item={item}
      page={{ width: 600, height: 800 }}
      selected
      view={{ width: 300, height: 400 }}
      zoom={2}
      select={select}
      edit={edit}
      commit={commit}
      remove={jest.fn()}
    />,
  );
  const [drag, resize] = create.mock.calls.map(([config]) => config);
  create.mockRestore();
  function gesture(handler: PanResponderCallbacks, dx = 0, dy = 0) {
    const event = {} as GestureResponderEvent;
    const state = {
      dx,
      dy,
      numberActiveTouches: 1,
    } as PanResponderGestureState;
    act(() => {
      handler.onPanResponderGrant!(event, state);
      handler.onPanResponderMove!(event, state);
      handler.onPanResponderRelease!(event, state);
    });
  }
  gesture(drag);
  expect(select).toHaveBeenCalledTimes(1);
  expect(edit).not.toHaveBeenCalled();
  gesture(drag);
  expect(edit).toHaveBeenCalledTimes(1);
  gesture(drag, 60, 80);
  expect(commit).toHaveBeenCalledWith(
    expect.objectContaining({ xRatio: 0.2, yRatio: 0.2 }),
    "MOVE",
  );
  gesture(resize, 60, 80);
  expect(commit).toHaveBeenCalledWith(
    expect.objectContaining({ wRatio: 0.5, hRatio: 0.2 }),
    "RESIZE",
  );
  expect(edit).toHaveBeenCalledTimes(1);
});
