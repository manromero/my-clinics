import { expect, it } from "vitest";
import { barWidth } from "./bar-width";

it.each([
  [100, 0, 0],
  [100, -10, 0],
  [-25, 100, 0],
  [0, 100, 0],
  [150, 100, 100],
  [100, 100, 100],
  [1, 3, 33.3333],
])("fills %s of a signed %s to %s percent", (net, total, expected) => {
  expect(barWidth(BigInt(net), BigInt(total))).toBe(expected);
});

it("keeps precise proportions for cents beyond safe integers", () => {
  const amount = BigInt("9007199254740993");
  expect(barWidth(amount - BigInt(1), amount)).toBe(99.9999);
});
