import type { ParseWorkerRequest, ParseWorkerResponse } from "../types/rpgle";
import { parseRpgle } from "../utils/parser";

self.onmessage = async (event: MessageEvent<ParseWorkerRequest>) => {
  const { jobId, file } = event.data;
  try {
    const text = await file.text();
    const data = parseRpgle(text);
    const response: ParseWorkerResponse = { jobId, ok: true, data };
    self.postMessage(response);
  } catch {
    const response: ParseWorkerResponse = {
      jobId,
      ok: false,
      error: "Error reading file. Please try again.",
    };
    self.postMessage(response);
  }
};

