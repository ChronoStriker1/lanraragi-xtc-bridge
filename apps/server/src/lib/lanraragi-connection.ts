import { LanraragiClient } from "./lanraragi-client";
import { normalizeDeviceBaseUrl } from "./xteink-client";

export type LanraragiSettingsPublic = {
  baseUrl: string;
  hasApiKey: boolean;
};

export type LanraragiSettingsUpdate = {
  baseUrl?: string;
  apiKey?: string;
};

export type TagStatEntry = { namespace: string; text: string; weight: string };

export type LanraragiConnectionManager = {
  getClient: () => LanraragiClient;
  getSettings: () => LanraragiSettingsPublic;
  updateSettings: (next: LanraragiSettingsUpdate) => LanraragiSettingsPublic;
  getVersion: () => number;
  getTagStats: () => Promise<TagStatEntry[]>;
};

const TAG_STATS_CACHE_MS = 5 * 60 * 1000;

export function createLanraragiConnectionManager(input: {
  baseUrl: string;
  apiKey: string;
}): LanraragiConnectionManager {
  let baseUrl = normalizeDeviceBaseUrl(input.baseUrl, "LANraragi");
  let apiKey = input.apiKey || "";
  let client = new LanraragiClient(baseUrl, apiKey);
  let version = 0;
  let tagStatsCache: { at: number; version: number; stats: TagStatEntry[] } | null = null;

  return {
    getClient: () => client,
    getSettings: () => ({
      baseUrl,
      hasApiKey: apiKey.trim().length > 0,
    }),
    updateSettings: (next) => {
      const nextBaseUrl = next.baseUrl !== undefined ? normalizeDeviceBaseUrl(next.baseUrl, "LANraragi") : baseUrl;
      const nextApiKey = next.apiKey !== undefined ? next.apiKey : apiKey;
      baseUrl = nextBaseUrl;
      apiKey = nextApiKey;
      client = new LanraragiClient(baseUrl, apiKey);
      version += 1;
      tagStatsCache = null;
      return {
        baseUrl,
        hasApiKey: apiKey.trim().length > 0,
      };
    },
    getVersion: () => version,
    getTagStats: async () => {
      const requestVersion = version;
      const now = Date.now();
      if (tagStatsCache && tagStatsCache.version === requestVersion && now - tagStatsCache.at < TAG_STATS_CACHE_MS) {
        return tagStatsCache.stats;
      }
      const stats = await client.getTagStats(1);
      if (version === requestVersion) {
        tagStatsCache = { at: now, version: requestVersion, stats };
      }
      return stats;
    },
  };
}
