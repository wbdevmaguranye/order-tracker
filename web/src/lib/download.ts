// The most rows a CSV file holds (the API's Csv.MaxRows): an export of more is turned down.
export const MAX_EXPORT_ROWS = 50_000;

// Saves a file the page has in memory (such as a CSV from the API) as a download named `fileName`.
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);   // a moment for the download to start
}
