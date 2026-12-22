declare module "cubejs" {
  export default class Cube {
    static fromString(s: string): Cube;
    static initSolver(): void;
    ep: number[];
    eo: number[];
    cp: number[];
    co: number[];
    asString(): string;
    edgeParity(): number;
    cornerParity(): number;
    solve(count?: number): string;
    move(sequence: string): Cube;
  }
}
