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

export type LanraragiConnectionManager = {
  getClient: () => LanraragiClient;
  getSettings: () => LanraragiSettingsPublic;
  updateSettings: (next: LanraragiSettingsUpdate) => LanraragiSettingsPublic;
  getVersion: () => number;
};

export function createLanraragiConnectionManager(input: {
  baseUrl: string;
  apiKey: string;
}): LanraragiConnectionManager {
  let baseUrl = normalizeDeviceBaseUrl(input.baseUrl, "LANraragi");
  let apiKey = input.apiKey || "";
  let client = new LanraragiClient(baseUrl, apiKey);
  let version = 0;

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
      return {
        baseUrl,
        hasApiKey: apiKey.trim().length > 0,
      };
    },
    getVersion: () => version,
  };
}
