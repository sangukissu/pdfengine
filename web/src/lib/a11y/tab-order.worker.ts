import { inspectTabOrder } from "./tab-order";

// Isolate the parser so the page can stop a slow or malformed document.
self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    self.postMessage(await inspectTabOrder(await data.arrayBuffer()));
  } catch {
    self.postMessage(null);
  }
};
