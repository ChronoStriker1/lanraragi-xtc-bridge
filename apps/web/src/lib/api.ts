import type { ConversionJob, ConversionSettings, DeviceFileEntry, SearchResponse } from "../types";

async function request(url: string, label: string, init?: RequestInit, includeBody = false): Promise<Response> {
  const response = await fetch(url, init);
  if (!response.ok) {
    if (!includeBody) {
      throw new Error(`${label} (${response.status})`);
    }
    const text = await response.text();
    throw new Error(`${label} (${response.status}): ${text.slice(0, 200)}`);
  }
  return response;
}

export async function fetchDefaults(): Promise<ConversionSettings> {
  const response = await request("/api/settings/defaults", "Defaults request failed");
  const body = (await response.json()) as { settings: ConversionSettings };
  return body.settings;
}

export async function fetchLanraragiSettings(): Promise<{ baseUrl: string; hasApiKey: boolean }> {
  const response = await request("/api/lanraragi/settings", "LANraragi settings request failed");
  const body = (await response.json()) as { settings: { baseUrl: string; hasApiKey: boolean } };
  return body.settings;
}

export async function updateLanraragiSettings(params: {
  baseUrl?: string;
  apiKey?: string;
}): Promise<{ baseUrl: string; hasApiKey: boolean }> {
  const response = await request(
    "/api/lanraragi/settings",
    "LANraragi settings update failed",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
    },
    true,
  );
  const body = (await response.json()) as { settings: { baseUrl: string; hasApiKey: boolean } };
  return body.settings;
}

export async function fetchDeviceDefaults(): Promise<{ baseUrl: string; path: string }> {
  const response = await request("/api/device/defaults", "Device defaults request failed");
  return (await response.json()) as { baseUrl: string; path: string };
}

export async function updateDeviceDefaults(params: {
  baseUrl?: string;
  path?: string;
}): Promise<{ baseUrl: string; path: string }> {
  const response = await request(
    "/api/device/settings",
    "Device defaults update failed",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
    },
    true,
  );
  const body = (await response.json()) as { settings: { baseUrl: string; path: string } };
  return body.settings;
}

export async function fetchArchives(params: {
  q: string;
  start: number;
  sortby: string;
  order: "asc" | "desc";
}): Promise<SearchResponse> {
  const query = new URLSearchParams({
    q: params.q,
    start: String(params.start),
    sortby: params.sortby,
    order: params.order,
  });

  const response = await request(`/api/archives?${query.toString()}`, "Archive request failed");
  return (await response.json()) as SearchResponse;
}

export async function fetchFacets(params: { namespace: "artist" | "group"; q?: string }): Promise<Array<{ name: string; count: number }>> {
  const query = new URLSearchParams({
    namespace: params.namespace,
  });
  if (params.q && params.q.trim()) {
    query.set("q", params.q.trim());
  }

  const response = await request(`/api/facets?${query.toString()}`, "Facet request failed");
  const body = (await response.json()) as { data: Array<{ name: string; count: number }> };
  return body.data;
}

export async function fetchTagSuggestions(params: { q: string; limit?: number }): Promise<string[]> {
  const query = new URLSearchParams();
  if (params.q.trim()) {
    query.set("q", params.q.trim());
  }
  if (params.limit) {
    query.set("limit", String(params.limit));
  }

  const response = await request(`/api/tags/suggest?${query.toString()}`, "Tag suggestion request failed");
  const body = (await response.json()) as { data: string[] };
  return body.data;
}

export async function convertArchive(id: string, settings: ConversionSettings): Promise<Blob> {
  const response = await request(
    `/api/convert/${encodeURIComponent(id)}`,
    "Conversion failed",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ settings }),
    },
    true,
  );
  return response.blob();
}

export async function startConversionJob(id: string, settings: ConversionSettings): Promise<ConversionJob> {
  const response = await request(
    `/api/convert/${encodeURIComponent(id)}/start`,
    "Failed to start conversion",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ settings }),
    },
    true,
  );
  const body = (await response.json()) as { job: ConversionJob };
  return body.job;
}

export async function fetchConversionJob(jobId: string): Promise<ConversionJob> {
  const response = await request(
    `/api/convert/jobs/${encodeURIComponent(jobId)}`,
    "Failed to fetch conversion job",
    undefined,
    true,
  );
  const body = (await response.json()) as { job: ConversionJob };
  return body.job;
}

export async function downloadConversionJob(jobId: string): Promise<Blob> {
  const response = await request(
    `/api/convert/jobs/${encodeURIComponent(jobId)}/download`,
    "Failed to download conversion output",
    undefined,
    true,
  );
  return response.blob();
}

export async function uploadConversionJob(params: {
  jobId: string;
  baseUrl: string;
  path: string;
}): Promise<{ ok: true; fileName: string; fileSize: number; baseUrl: string; path: string }> {
  const response = await request(
    `/api/convert/jobs/${encodeURIComponent(params.jobId)}/upload`,
    "Failed to upload conversion output",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        baseUrl: params.baseUrl,
        path: params.path,
      }),
    },
    true,
  );
  return (await response.json()) as { ok: true; fileName: string; fileSize: number; baseUrl: string; path: string };
}

export async function fetchDeviceFiles(params: {
  baseUrl: string;
  path: string;
}): Promise<{ baseUrl: string; path: string; files: DeviceFileEntry[] }> {
  const query = new URLSearchParams({
    baseUrl: params.baseUrl,
    path: params.path,
  });
  const response = await request(
    `/api/device/files?${query.toString()}`,
    "Device file list failed",
    undefined,
    true,
  );
  return (await response.json()) as { baseUrl: string; path: string; files: DeviceFileEntry[] };
}

export async function createDeviceFolder(params: {
  baseUrl: string;
  path: string;
  name: string;
}): Promise<void> {
  await request(
    "/api/device/mkdir",
    "Device mkdir failed",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
    },
    true,
  );
}

export function thumbnailUrl(id: string): string {
  return `/api/archives/${encodeURIComponent(id)}/thumbnail`;
}

export function archivePageUrl(id: string, pagePath: string): string {
  const query = new URLSearchParams({ path: pagePath });
  return `/api/archives/${encodeURIComponent(id)}/page?${query.toString()}`;
}

export function conversionFrameUrl(jobId: string, version: number): string {
  const query = new URLSearchParams({ v: String(version) });
  return `/api/convert/jobs/${encodeURIComponent(jobId)}/frame?${query.toString()}`;
}
