import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import type { AppConfig } from "./config";
import { convertArchiveToXtc } from "./conversion";
import type { LanraragiClient } from "./lanraragi-client";
import { defaultConversionSettings } from "./settings";

describe("convertArchiveToXtc tempRootAbsolute handling", () => {
  it("creates missing tempRootAbsolute and fails loudly when it cannot be created", async () => {
    const base = await mkdtemp(path.join(tmpdir(), "lrr-xtc-test-"));
    try {
      const dummyConverter = path.join(base, "cbz2xtc.py");
      await writeFile(dummyConverter, "", "utf8");
      const missingTempRoot = path.join(base, "nested", "tmp-root");

      const fakeLrr = {
        getArchiveMetadata: async () => {
          throw new Error("stop-after-mkdir");
        },
      } as unknown as LanraragiClient;

      const makeConfig = (tempRootAbsolute: string): AppConfig => ({
        PORT: 3000,
        SERVER_PUBLIC_URL: "http://localhost:3000",
        LANRARAGI_BASE_URL: "http://localhost:3001",
        LANRARAGI_API_KEY: "",
        XTEINK_BASE_URL: "http://xteink.local",
        DEVICE_SETTINGS_FILE: ".runtime/device-settings.json",
        CBZ2XTC_PATH: dummyConverter,
        PNG2XTC_PATH: "",
        PYTHON_BIN: "python3",
        TEMP_ROOT: tempRootAbsolute,
        PAGE_FETCH_CONCURRENCY: 2,
        GLOBAL_PAGE_FETCH_CONCURRENCY: 2,
        USE_LRR_PAGE_EXTRACTION: true,
        tempRootAbsolute,
      });

      await assert.rejects(
        () =>
          convertArchiveToXtc({
            config: makeConfig(missingTempRoot),
            lrr: fakeLrr,
            archiveId: "abc",
            settings: defaultConversionSettings,
          }),
        /stop-after-mkdir/,
      );
      assert.equal(existsSync(missingTempRoot), true);

      const blockingFile = path.join(base, "not-a-dir");
      await writeFile(blockingFile, "x", "utf8");
      await assert.rejects(
        () =>
          convertArchiveToXtc({
            config: makeConfig(path.join(blockingFile, "sub")),
            lrr: fakeLrr,
            archiveId: "abc",
            settings: defaultConversionSettings,
          }),
        (err: unknown) => {
          assert.ok(err instanceof Error);
          assert.equal(/stop-after-mkdir/.test(err.message), false);
          return true;
        },
      );
    } finally {
      await rm(base, { recursive: true, force: true });
    }
  });
});
