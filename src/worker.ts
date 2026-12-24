import { solve, phaseOne } from "./solver";
import { shallow } from "./study";
self.onmessage = ({ data }) => {
  try {
    const start = performance.now();
    const moves = solve(data);
    const middle = performance.now();
    self.postMessage({
      moves,
      phase: phaseOne(data, moves),
      ms: middle - start,
    });
    const result = shallow(data);
    self.postMessage({
      comparison: { ...result, ms: performance.now() - middle },
    });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
