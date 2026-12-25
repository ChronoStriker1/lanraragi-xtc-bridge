import { URL } from "node:url";
import type { ArchivePagesResponse, ArchiveRecord, SearchResponse } from "../types";

type QueryValue = string | number | boolean | undefined | null;

function makeAuthHeader(apiKey: string): string | undefined {
  if (!apiKey) return undefined;
  return `Bearer ${Buffer.from(apiKey).toString("base64")}`;
}

export class LanraragiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  private buildUrl(pathname: string, query?: Record<string, QueryValue>): string {
    const url = new URL(pathname, this.baseUrl);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null || value === "") continue;
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey) {
      url.searchParams.set("key", this.apiKey);
    }
    return url.toString();
  }

  private async request(url: string | URL, label: string, maxErrorLen = 200): Promise<Response> {
    const auth = makeAuthHeader(this.apiKey);
    const response = await fetch(url, {
      headers: auth ? { Authorization: auth } : {},
    });

    if (!response.ok) {
      if (maxErrorLen <= 0) {
        throw new Error(`${label} (${response.status})`);
      }
      const text = await response.text();
      throw new Error(`${label} (${response.status}): ${text.slice(0, maxErrorLen)}`);
    }

    return response;
  }

  private async fetchJson<T>(pathname: string, query?: Record<string, QueryValue>): Promise<T> {
    const response = await this.request(this.buildUrl(pathname, query), "LANraragi request failed");
    return (await response.json()) as T;
  }

  async ping(): Promise<{ name?: string; version?: string }> {
    return this.fetchJson<{ name?: string; version?: string }>("/api/info");
  }

  async searchArchives(params: {
    filter: string;
    start: number;
    sortby: string;
    order: "asc" | "desc";
  }): Promise<SearchResponse> {
    return this.fetchJson<SearchResponse>("/api/search", params);
  }

  async getArchiveMetadata(id: string): Promise<ArchiveRecord> {
    return this.fetchJson<ArchiveRecord>(`/api/archives/${encodeURIComponent(id)}/metadata`);
  }

  async getArchivePages(id: string, options?: { force?: boolean }): Promise<string[]> {
    const data = await this.fetchJson<ArchivePagesResponse>(`/api/archives/${encodeURIComponent(id)}/files`, {
      force: options?.force ? "true" : "false",
    });
    return data.pages ?? [];
  }

  async getTagStats(minweight = 1): Promise<Array<{ namespace: string; text: string; weight: string }>> {
    return this.fetchJson<Array<{ namespace: string; text: string; weight: string }>>("/api/database/stats", {
      minweight,
    });
  }

  async getArchiveThumbnail(id: string): Promise<Response> {
    return this.request(
      this.buildUrl(`/api/archives/${encodeURIComponent(id)}/thumbnail`),
      "Thumbnail request failed",
      0,
    );
  }

  async getArchivePage(id: string, pagePath: string): Promise<Response> {
    return this.request(
      this.buildUrl(`/api/archives/${encodeURIComponent(id)}/page`, { path: pagePath }),
      "Page request failed",
      120,
    );
  }

  async downloadArchive(id: string): Promise<Response> {
    return this.request(
      this.buildUrl(`/api/archives/${encodeURIComponent(id)}/download`),
      "Archive download failed",
    );
  }

  async downloadByPageUrl(pagePathOrUrl: string): Promise<Response> {
    const url = pagePathOrUrl.startsWith("http")
      ? new URL(pagePathOrUrl)
      : new URL(pagePathOrUrl, this.baseUrl);

    if (this.apiKey && !url.searchParams.get("key")) {
      url.searchParams.set("key", this.apiKey);
    }

    return this.request(url, "Page fetch failed", 120);
  }
}
