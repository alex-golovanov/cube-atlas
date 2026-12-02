import { decode, type Pieces } from "./pieces";
import { type Move, moves, solved, turn } from "./stickers";

const transforms = moves.map((m) => decode(3, turn(3, solved(3), m)));
export const transform = (move: Move) => transforms[moves.indexOf(move)];

interface Coordinate {
  count: number;
  encode: (pieces: Pieces) => number;
  unpack: (rank: number) => number[];
  pack: (values: number[]) => number;
  source: (m: Pieces) => number[];
  orient?: (m: Pieces) => number[];
  base?: number;
}
function orientation(
  count: number,
  base: number,
  key: "co" | "eo",
): Coordinate {
  const pack = (values: number[]) => {
    let code = 0;
    for (let i = 0; i < count - 1; i++) code = code * base + values[i];
    return code;
  };
  return {
    count: base ** (count - 1),
    base,
    pack,
    encode: (p) => pack(p[key]),
    source: (m) => (key === "co" ? m.cp : m.ep),
    orient: (m) => m[key],
    unpack(rank) {
      const values = Array<number>(count);
      let sum = 0;
      for (let i = count - 2; i >= 0; i--) {
        values[i] = rank % base;
        sum += values[i];
        rank = Math.floor(rank / base);
      }
      values[count - 1] = (base - (sum % base)) % base;
      return values;
    },
  };
}

const factorial = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const bitCount = new Uint8Array(4096);
for (let i = 1; i < bitCount.length; i++)
  bitCount[i] = bitCount[i >> 1] + (i & 1);

function permutation(count: number, key: "cp" | "ep", offset = 0): Coordinate {
  const pack = (values: number[]) => {
    let used = 0,
      rank = 0;
    for (let i = 0; i < count; i++) {
      const bit = 1 << values[i];
      rank = rank * (count - i) + values[i] - bitCount[used & (bit - 1)];
      used |= bit;
    }
    return rank;
  };
  const subset = (p: Pieces) =>
    p[key].slice(offset, offset + count).map((v) => v - offset);
  return {
    count: factorial[count],
    pack,
    encode: (p) => pack(subset(p)),
    source: subset,
    unpack(rank) {
      const available = Array.from({ length: count }, (_, i) => i);
      const values: number[] = [];
      for (let i = count - 1; i >= 0; i--) {
        const index = Math.floor(rank / factorial[i]);
        values.push(available.splice(index, 1)[0]);
        rank %= factorial[i];
      }
      return values;
    },
  };
}

function slicePlacement(): Coordinate {
  // Descending order puts the solved mask (high four bits) at rank zero.
  const masks = Array.from({ length: 4096 }, (_, i) => 4095 - i).filter(
    (m) => bitCount[m] === 4,
  );
  const ranks = new Uint16Array(4096);
  masks.forEach((m, i) => {
    ranks[m] = i;
  });
  const pack = (v: number[]) =>
    ranks[v.reduce((mask, value, i) => mask | (value << i), 0)];
  return {
    count: masks.length,
    pack,
    encode: (p) => pack(p.ep.map((v) => Number(v >= 8))),
    source: (m) => m.ep,
    unpack: (rank) =>
      Array.from({ length: 12 }, (_, i) => (masks[rank] >> i) & 1),
  };
}

function transitions(c: Coordinate, allowed: Move[]) {
  const table = new Uint16Array(c.count * allowed.length);
  const sources = allowed.map((m) => c.source(transform(m)));
  const offsets = allowed.map((m) => c.orient?.(transform(m)));
  for (let rank = 0; rank < c.count; rank++) {
    const values = c.unpack(rank);
    for (let j = 0; j < allowed.length; j++) {
      const offset = offsets[j];
      const next = sources[j].map((p, i) =>
        offset ? (values[p] + offset[i]) % (c.base ?? 1) : values[p],
      );
      table[rank * allowed.length + j] = c.pack(next);
    }
  }
  return table;
}

/** Exact distances on one projected coordinate or a pair, via breadth-first search. */
function distances(width: number, a: Uint16Array, b?: Uint16Array): Uint8Array {
  const stride = b ? b.length / width : 1;
  const depth = new Uint8Array((a.length / width) * stride).fill(255);
  const queue = new Uint32Array(depth.length);
  depth[0] = 0;
  let end = 1;
  for (let read = 0; read < end; read++) {
    const node = queue[read];
    const ai = Math.floor(node / stride) * width,
      bi = (node % stride) * width;
    for (let j = 0; j < width; j++) {
      const next = a[ai + j] * stride + (b ? b[bi + j] : 0);
      if (depth[next] !== 255) continue;
      depth[next] = depth[node] + 1;
      queue[end++] = next;
    }
  }
  return depth;
}

const noCoordinate: Coordinate = {
  count: 1,
  encode: () => 0,
  pack: () => 0,
  unpack: () => [],
  source: () => [],
};

function searchPhase(
  allowed: Move[],
  a: Coordinate,
  b: Coordinate,
  shared = noCoordinate,
) {
  const width = allowed.length;
  const ta = transitions(a, allowed),
    tb = transitions(b, allowed),
    tc = transitions(shared, allowed);
  const da = distances(width, ta, shared.count > 1 ? tc : undefined);
  const db = distances(width, tb, shared.count > 1 ? tc : undefined);
  const sides = allowed.map((move) => "URFDLB".indexOf(move[0]));
  const stride = shared.count;

  return (pieces: Pieces): Move[] => {
    const path: Move[] = [];
    function dfs(
      x: number,
      y: number,
      z: number,
      remaining: number,
      previous: number,
    ): boolean {
      if (Math.max(da[x * stride + z], db[y * stride + z]) > remaining)
        return false;
      if (remaining === 0) return x === 0 && y === 0 && z === 0;
      for (let j = 0; j < width; j++) {
        const face = sides[j];
        // Adjacent turns on the same face collapse; opposite faces commute.
        if (face === previous || previous === face + 3) continue;
        if (
          dfs(
            ta[x * width + j],
            tb[y * width + j],
            tc[z * width + j],
            remaining - 1,
            face,
          )
        ) {
          path.push(allowed[j]);
          return true;
        }
      }
      return false;
    }
    const x = a.encode(pieces),
      y = b.encode(pieces),
      z = shared.encode(pieces);
    for (
      let depth = Math.max(da[x * stride + z], db[y * stride + z]);
      ;
      depth++
    ) {
      if (dfs(x, y, z, depth, -1)) return path.reverse();
    }
  };
}

export function makePocketSearch() {
  return searchPhase(
    moves.filter((m) => "URF".includes(m[0])),
    permutation(8, "cp"),
    orientation(8, 3, "co"),
  );
}
export function makeFirstPhase() {
  return searchPhase(
    moves,
    orientation(8, 3, "co"),
    orientation(12, 2, "eo"),
    slicePlacement(),
  );
}
export function makeSecondPhase() {
  return searchPhase(
    moves.filter((m) => "UD".includes(m[0]) || m.endsWith("2")),
    permutation(8, "cp"),
    permutation(8, "ep"),
    permutation(4, "ep", 8),
  );
}
