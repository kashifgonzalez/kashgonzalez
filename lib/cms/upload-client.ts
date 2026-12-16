/**
 * Browser side of an upload, for the dashboard (Phase 8C). Holds no secrets.
 *
 *   const { id } = await uploadMedia(file, { width, height, alt, onProgress: (p) => setPct(p) });
 *
 * 1. asks /api/admin/uploads for a one-file link (type and size are checked first),
 * 2. sends the file straight to R2 with progress (XMLHttpRequest reports upload progress;
 *    fetch doesn't), so large videos never pass through the website's server,
 * 3. tells /api/admin/uploads/complete, which checks the stored file and records it as a draft.
 */
import { checkUpload } from "./media-rules";

export class UploadError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Options = {
  width?: number;
  height?: number;
  durationS?: number;
  alt?: string;
  /** 0 to 1. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
};

async function post(path: string, body: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new UploadError(data.error ?? `http_${res.status}`, data.message ?? "The upload couldn't be started.");
  return data;
}

function put(url: string, file: File, headers: Record<string, string>, onProgress?: (f: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new UploadError("storage", "The file didn't reach storage. Please try again."));
    xhr.onerror = () => reject(new UploadError("network", "The connection dropped during the upload. Please try again."));
    xhr.onabort = () => reject(new UploadError("aborted", "Upload cancelled."));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export async function uploadMedia(file: File, opts: Options = {}): Promise<{ id: string; kind: "image" | "video" }> {
  const check = checkUpload(file.type, file.size);
  if (!check.ok) throw new UploadError(check.error, check.message);

  const link = await post("/api/admin/uploads", { contentType: file.type, size: file.size });
  await put(link.uploadUrl, file, link.headers, opts.onProgress, opts.signal);
  opts.onProgress?.(1);
  return post("/api/admin/uploads/complete", {
    key: link.key,
    width: opts.width,
    height: opts.height,
    durationS: opts.durationS,
    alt: opts.alt,
  });
}
