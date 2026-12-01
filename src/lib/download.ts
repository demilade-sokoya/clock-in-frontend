/**
 * lib/download.ts — helpers to save a Blob as a file (pure browser APIs, no network).
 * Used by the CSV export (components/admin/ExportButton.tsx).
 */

/**
 * Reads the file name out of a Content-Disposition header.
 * Handles `filename="x.csv"`, `filename=x.csv` and RFC 5987 `filename*=UTF-8''x.csv`.
 * @param header The raw header value (or null when absent/not exposed by CORS).
 * @returns The file name, or null if none could be found.
 */
export function parseContentDispositionFilename(header: string | null): string | null {
  if (!header) return null
  const encoded = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header)
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim())
    } catch {
      // fall through to the plain form
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/.exec(header)
  const name = plain?.[1] ?? plain?.[2]
  return name ? name.trim() : null
}

/**
 * Triggers a browser download of `blob` under `filename`.
 * Why the temporary link: a Blob has no URL until we create one, and clicking a hidden
 * anchor with the `download` attribute is the standard way to save it.
 * @param blob The file contents.
 * @param filename The suggested file name.
 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoke on the next tick so the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
