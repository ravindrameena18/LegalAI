import { describe, expect, test } from "vitest";
import { resolveSafeReturnPath } from "./safe-return-path";

describe("resolveSafeReturnPath", () => {
  const origin = "https://legalai.example";

  test("preserves a same-origin workspace route and its query", () => {
    expect(resolveSafeReturnPath("/documents?filter=ready", origin)).toBe("/documents?filter=ready");
  });

  test.each(["//attacker.example/path", "https://attacker.example/path", "/login", "/register/reset", "documents"])(
    "falls back for an unsafe return target: %s",
    (target) => {
      expect(resolveSafeReturnPath(target, origin)).toBe("/dashboard");
    },
  );

  test("falls back when the origin itself is invalid", () => {
    expect(resolveSafeReturnPath("/documents", "not a URL")).toBe("/dashboard");
  });
});
