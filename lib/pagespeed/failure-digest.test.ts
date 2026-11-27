import { describe, expect, it } from "vitest";
import type { PageSpeedErrorKind } from "./client";
import { ERROR_COPY } from "./error-copy";
import { decodeFailureDigest, encodeFailureDigest } from "./failure-digest";

const KINDS = Object.keys(ERROR_COPY) as PageSpeedErrorKind[];

describe("failure digest round trip", () => {
  it.each(KINDS)("%s without a status", (kind) => {
    expect(decodeFailureDigest(encodeFailureDigest({ kind }))).toEqual({ kind });
  });

  it.each(KINDS)("%s with a status", (kind) => {
    expect(decodeFailureDigest(encodeFailureDigest({ kind, status: 429 }))).toEqual({ kind, status: 429 });
  });

  it("uses the documented format", () => {
    expect(encodeFailureDigest({ kind: "rate_limited", status: 429 })).toBe("PAGESPEED_FAILURE:rate_limited:429");
    expect(encodeFailureDigest({ kind: "timeout" })).toBe("PAGESPEED_FAILURE:timeout");
  });
});

describe("decodeFailureDigest rejects anything else", () => {
  it.each([
    ["undefined", undefined],
    ["null", null],
    ["number", 42],
    ["object", { kind: "timeout" }],
    ["empty string", ""],
    ["a Next digest", "1234567890"],
    ["wrong prefix", "OTHER:timeout"],
    ["prefix only", "PAGESPEED_FAILURE"],
    ["empty kind", "PAGESPEED_FAILURE:"],
    ["unknown kind", "PAGESPEED_FAILURE:exploded"],
    ["__proto__", "PAGESPEED_FAILURE:__proto__"],
    ["constructor", "PAGESPEED_FAILURE:constructor"],
    ["toString", "PAGESPEED_FAILURE:toString"],
    ["extra segments", "PAGESPEED_FAILURE:timeout:504:extra"],
    ["non-numeric status", "PAGESPEED_FAILURE:upstream:abc"],
    ["fractional status", "PAGESPEED_FAILURE:upstream:50.5"],
    ["negative status", "PAGESPEED_FAILURE:upstream:-500"],
    ["status too low", "PAGESPEED_FAILURE:upstream:099"],
    ["status too high", "PAGESPEED_FAILURE:upstream:600"],
    ["status with spaces", "PAGESPEED_FAILURE:upstream: 500"],
    ["empty status", "PAGESPEED_FAILURE:upstream:"],
    ["lowercase prefix", "pagespeed_failure:timeout"],
  ])("%s", (_label, value) => {
    expect(decodeFailureDigest(value)).toBeNull();
  });
});
