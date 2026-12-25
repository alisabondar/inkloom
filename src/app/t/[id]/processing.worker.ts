/// <reference lib="webworker" />
import { answer, type WorkerRequest, type WorkerResponse } from './processing';

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  let reply: WorkerResponse;
  try {
    reply = answer(event.data);
  } catch (err) {
    reply = { id: event.data.id, error: err instanceof Error ? err.message : 'Processing failed' };
  }
  // A numbered picture holds millions of values, so hand them over instead of copying them.
  const { picture } = reply;
  (self as unknown as Worker).postMessage(reply, picture ? [picture.ids.buffer, picture.painted.data.buffer] : []);
};
