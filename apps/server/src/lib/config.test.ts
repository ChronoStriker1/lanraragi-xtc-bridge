import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "./config";

function withEnv(overrides: Record<string, string | undefined>, fn: () => void): void {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(overrides)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe("loadConfig GLOBAL_PAGE_FETCH_CONCURRENCY", () => {
  const baseEnv = {
    LANRARAGI_BASE_URL: "http://localhost:3001",
    CBZ2XTC_PATH: "/tmp/cbz2xtc.py",
  };

  it("defaults to 8 and accepts valid values", () => {
    withEnv({ ...baseEnv, GLOBAL_PAGE_FETCH_CONCURRENCY: undefined }, () => {
      assert.equal(loadConfig().GLOBAL_PAGE_FETCH_CONCURRENCY, 8);
    });
    withEnv({ ...baseEnv, GLOBAL_PAGE_FETCH_CONCURRENCY: "12" }, () => {
      assert.equal(loadConfig().GLOBAL_PAGE_FETCH_CONCURRENCY, 12);
    });
  });

  it("rejects non-numeric and out-of-range values", () => {
    for (const bad of ["abc", "0", "17", "-1"]) {
      withEnv({ ...baseEnv, GLOBAL_PAGE_FETCH_CONCURRENCY: bad }, () => {
        assert.throws(() => loadConfig());
      });
    }
  });
});
