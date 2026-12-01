import { describe, expect, it } from "vitest";
import { cn, errorCode } from "@/lib/utils";

describe("cn", () => {
  it("joins truthy class names and drops falsy ones", () => {
    expect(cn("a", false, undefined, "c")).toBe("a c");
  });

  it("lets a later Tailwind utility win over a conflicting earlier one", () => {
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });
});

describe("errorCode", () => {
  it("returns the code as a string", () => {
    expect(errorCode(Object.assign(new Error("postgres://secret"), { code: "P1001" }))).toBe("P1001");
    expect(errorCode({ code: 42 })).toBe("42");
  });

  it.each([new Error("no code here"), "a string", null, undefined])("returns unknown for %j", (value) => {
    expect(errorCode(value)).toBe("unknown");
  });
});
