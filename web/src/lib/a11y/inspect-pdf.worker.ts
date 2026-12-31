import { inspectTabOrder } from "./tab-order";
import { inspectFormKind } from "./form-kind";

// Isolate the parser so the page can stop a slow or malformed document.
self.onmessage = async ({ data }: MessageEvent<{ file: File; mode: "tab" | "form" }>) => {
  try {
    const bytes = await data.file.arrayBuffer();
    self.postMessage(data.mode === "form" ? await inspectFormKind(bytes) : await inspectTabOrder(bytes));
  } catch {
    self.postMessage(null);
  }
};
