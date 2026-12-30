// Traces parts away from the page, so nothing freezes. See steadyOutline.js.
import { tracePixels } from './traceOutline';

self.onmessage = ({ data: { key, pixels } }) => {
  let traced = null;
  try {
    traced = tracePixels(pixels);
  } catch (error) {
    console.error('Failed to trace a part:', error);
  }
  self.postMessage({ key, traced });
};
