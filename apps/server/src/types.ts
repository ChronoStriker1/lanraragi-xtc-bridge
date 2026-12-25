export type ArchiveRecord = {
  arcid: string;
  title: string;
  filename: string;
  tags: string;
  summary: string;
  isnew: string | boolean;
  extension: string;
  progress: number;
  pagecount: number;
  lastreadtime: number;
  size: number;
};

export type SearchResponse = {
  recordsTotal: number;
  recordsFiltered: number;
  data: ArchiveRecord[];
};

export type ArchivePagesResponse = {
  pages: string[];
};

export type ConversionSettings = {
  orientation: "landscape" | "portrait";
  splitMode: "overlap" | "split" | "nosplit";
  noDither: boolean;
  overlap: boolean;
  splitSpreads: string;
  splitAll: boolean;
  skip: string;
  only: string;
  dontSplit: string;
  contrastBoost: string;
  margin: string;
  includeOverviews: boolean;
  sidewaysOverviews: boolean;
  selectOverviews: string;
  start: number | null;
  stop: number | null;
  padBlack: boolean;
  hsplitCount: number | null;
  hsplitOverlap: number | null;
  hsplitMaxWidth: number | null;
  vsplitTarget: number | null;
  vsplitMinOverlap: number | null;
  sampleSet: string;
};

export type JobStatus = "queued" | "running" | "completed" | "failed";

export type JobPage = {
  label: string;
  done: boolean;
};

export type ConversionJobSnapshot = {
  jobId: string;
  archiveId: string;
  status: JobStatus;
  stage: string;
  message: string;
  progress: number;
  totalPages: number;
  completedPages: number;
  pages: JobPage[];
  currentPagePath: string | null;
  currentConvertedFrameLabel: string | null;
  convertedFrameVersion: number;
  error: string | null;
  downloadName: string | null;
  fileSize: number | null;
  createdAt: string;
  updatedAt: string;
};

export type XteinkFileEntry = {
  name: string;
  size: number;
  isDirectory: boolean;
  isEpub: boolean;
};
