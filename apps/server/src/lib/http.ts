import type { Context } from "hono";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

export function disableRequestIdleTimeout(c: Context): void {
  const server = c.env as { timeout?: (req: Request, seconds: number) => void } | undefined;
  server?.timeout?.(c.req.raw, 0);
}

function encodeRfc5987ValueChars(input: string): string {
  return encodeURIComponent(input).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function formatContentDisposition(downloadName: string): string {
  const utf8Safe = Buffer.from(downloadName, "utf8")
    .toString("utf8")
    .replace(/[\r\n\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim() || "download";

  const extMatch = utf8Safe.match(/(\.[a-zA-Z0-9]{1,16})$/);
  const ext = extMatch ? extMatch[1] : "";
  const rawStem = ext ? utf8Safe.slice(0, -ext.length) : utf8Safe;
  const cleanedStem = rawStem
    .replace(/[^\x20-\x7e]|["\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const asciiFallback = `${/[a-zA-Z0-9]/.test(cleanedStem) ? cleanedStem : "download"}${ext}`;
  const encodedUtf8 = encodeRfc5987ValueChars(utf8Safe);

  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;
}

export async function streamFileAsResponse(params: {
  filePath: string;
  downloadName: string;
  contentType?: string;
  onDone?: () => void;
}): Promise<Response> {
  const fileInfo = await stat(params.filePath);
  const headers = {
    "content-type": params.contentType ?? "application/octet-stream",
    "content-length": String(fileInfo.size),
    "content-disposition": formatContentDisposition(params.downloadName),
    "cache-control": "no-store",
  };
  const stream = createReadStream(params.filePath);
  let responseReady = false;
  if (params.onDone) {
    let done = false;
    const finish = () => {
      if (!responseReady || done) return;
      done = true;
      params.onDone?.();
    };
    stream.on("close", finish);
    stream.on("error", finish);
  }

  try {
    const response = new Response(stream as unknown as BodyInit, { headers });
    responseReady = true;
    return response;
  } catch (error) {
    stream.destroy();
    throw error;
  }
}
