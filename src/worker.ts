import { solve } from "./solver";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ moves: solve(data) });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
