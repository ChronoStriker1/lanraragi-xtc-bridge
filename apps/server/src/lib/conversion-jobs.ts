import { randomUUID } from "node:crypto";
import type { AppConfig } from "./config";
import { convertArchiveToXtc, type ConversionArtifact, type ConversionProgressEvent } from "./conversion";
import { LanraragiClient } from "./lanraragi-client";
import type { ConversionJobSnapshot, ConversionSettings } from "../types";
import { logError } from "./logger";

export type { ConversionJobSnapshot };

type ConversionJobRecord = {
  snapshot: ConversionJobSnapshot;
  artifact: ConversionArtifact | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  currentConvertedFramePath: string | null;
  completedPageIndices: Set<number>;
};

const JOB_TTL_MS = 15 * 60 * 1000;
const jobs = new Map<string, ConversionJobRecord>();

function nowIso(): string {
  return new Date().toISOString();
}

function updateProgress(snapshot: ConversionJobSnapshot): void {
  if (snapshot.status === "completed") {
    snapshot.progress = 1;
    return;
  }
  if (snapshot.status === "failed") {
    return;
  }
  if (snapshot.totalPages > 0) {
    const pagePart = Math.min(0.7, (snapshot.completedPages / snapshot.totalPages) * 0.7);
    if (snapshot.stage === "cbz2xtc") {
      snapshot.progress = Math.max(pagePart, 0.85);
      return;
    }
    snapshot.progress = Math.max(snapshot.progress, pagePart);
    return;
  }
  if (snapshot.stage === "cbz2xtc") {
    snapshot.progress = Math.max(snapshot.progress, 0.85);
    return;
  }
  if (snapshot.stage === "archive-download") {
    snapshot.progress = Math.max(snapshot.progress, 0.35);
    return;
  }
  if (snapshot.status === "running") {
    snapshot.progress = Math.max(snapshot.progress, 0.1);
  }
}

function scheduleCleanup(record: ConversionJobRecord): void {
  const { jobId } = record.snapshot;
  record.cleanupTimer = setTimeout(async () => {
    try {
      await record.artifact?.dispose();
    } catch (error) {
      logError(`job cleanup failed jobId=${jobId} ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      jobs.delete(jobId);
    }
  }, JOB_TTL_MS);
}

function applyProgressEvent(record: ConversionJobRecord, event: ConversionProgressEvent): void {
  const { snapshot } = record;
  snapshot.updatedAt = nowIso();
  if (event.type === "stage") {
    snapshot.stage = event.stage;
    snapshot.message = event.message;
  } else if (event.type === "pages_discovered") {
    snapshot.totalPages = event.total;
    snapshot.completedPages = 0;
    record.completedPageIndices.clear();
    snapshot.pages = event.pages.map((label) => ({ label, done: false }));
    snapshot.message = `Found ${event.total} pages`;
  } else if (event.type === "page_done") {
    snapshot.totalPages = event.total;
    record.completedPageIndices.add(event.index);
    snapshot.completedPages = record.completedPageIndices.size;
    snapshot.currentPagePath = event.page;
    if (snapshot.pages.length >= event.index) {
      snapshot.pages[event.index - 1] = {
        label: snapshot.pages[event.index - 1]?.label || event.page,
        done: true,
      };
    }
    snapshot.message = `Downloaded page ${event.index}/${event.total}`;
  } else if (event.type === "cbz2xtc_frame") {
    record.currentConvertedFramePath = event.framePath;
    snapshot.currentConvertedFrameLabel = event.frameLabel;
    snapshot.convertedFrameVersion += 1;
    snapshot.message = `Converting frame ${event.frameLabel}`;
  } else if (event.type === "cbz2xtc_summary") {
    snapshot.message = event.summary;
  }
  updateProgress(snapshot);
}

export function startConversionJob(params: {
  config: AppConfig;
  lrr: LanraragiClient;
  archiveId: string;
  settings: ConversionSettings;
}): ConversionJobSnapshot {
  const jobId = randomUUID();
  const snapshot: ConversionJobSnapshot = {
    jobId,
    archiveId: params.archiveId,
    status: "queued",
    stage: "queued",
    message: "Queued",
    progress: 0,
    totalPages: 0,
    completedPages: 0,
    pages: [],
    currentPagePath: null,
    currentConvertedFrameLabel: null,
    convertedFrameVersion: 0,
    error: null,
    downloadName: null,
    fileSize: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  const record: ConversionJobRecord = {
    snapshot,
    artifact: null,
    cleanupTimer: null,
    currentConvertedFramePath: null,
    completedPageIndices: new Set<number>(),
  };
  jobs.set(jobId, record);

  void (async () => {
    record.snapshot.status = "running";
    record.snapshot.stage = "starting";
    record.snapshot.message = "Starting conversion";
    record.snapshot.updatedAt = nowIso();
    updateProgress(record.snapshot);

    try {
      const artifact = await convertArchiveToXtc({
        config: params.config,
        lrr: params.lrr,
        archiveId: params.archiveId,
        settings: params.settings,
        onProgress: (event) => {
          applyProgressEvent(record, event);
        },
      });

      record.artifact = artifact;
      record.snapshot.status = "completed";
      record.snapshot.stage = "completed";
      record.snapshot.message = "Conversion complete, ready to download";
      record.snapshot.progress = 1;
      record.snapshot.downloadName = artifact.downloadName;
      record.snapshot.fileSize = artifact.fileSize;
      record.snapshot.updatedAt = nowIso();
      scheduleCleanup(record);
    } catch (error) {
      record.snapshot.status = "failed";
      record.snapshot.stage = "failed";
      record.snapshot.error = error instanceof Error ? error.message : String(error);
      record.snapshot.message = record.snapshot.error;
      record.snapshot.updatedAt = nowIso();
      scheduleCleanup(record);
    }
  })();

  return snapshot;
}

export function getConversionJob(jobId: string): ConversionJobSnapshot | null {
  const record = jobs.get(jobId);
  return record ? record.snapshot : null;
}

export function getConversionJobFrame(jobId: string): string | null {
  return jobs.get(jobId)?.currentConvertedFramePath ?? null;
}

export type ClaimedJobArtifact = {
  artifact: ConversionArtifact;
  restore: () => void;
};

export function claimJobArtifact(jobId: string): ClaimedJobArtifact | null {
  const record = jobs.get(jobId);
  if (!record || record.snapshot.status !== "completed" || !record.artifact) {
    return null;
  }

  if (record.cleanupTimer) {
    clearTimeout(record.cleanupTimer);
    record.cleanupTimer = null;
  }

  const artifact = record.artifact;
  record.artifact = null;
  jobs.delete(jobId);

  let restored = false;
  return {
    artifact,
    restore: () => {
      if (restored) return;
      restored = true;
      record.artifact = artifact;
      jobs.set(jobId, record);
      scheduleCleanup(record);
    },
  };
}

export function takeJobArtifact(jobId: string): ConversionArtifact | null {
  return claimJobArtifact(jobId)?.artifact ?? null;
}
