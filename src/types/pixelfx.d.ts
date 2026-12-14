declare module 'pixelfx' {
  export interface FxFrame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }

  export interface FxMeta {
    name?: string;
    desc?: string;
    tags?: string[];
    size?: [number, number];
    origin?: [number, number];
    duration?: number;
    loop?: boolean;
    fps?: number;
    bg?: string;
    options?: Record<string, unknown>;
  }

  export interface FxOptions {
    x?: number;
    y?: number;
    flip?: boolean;
    angle?: number;
    seed?: number;
    palette?: string[];
    light?: number;
    [key: string]: unknown;
  }

  export interface FxInstance {
    meta: FxMeta;
    options: FxOptions;
    readonly t: number;
    update(dt: number): void;
    draw(frame: FxFrame, layer?: 'back' | 'front'): void;
    stop(): void;
    done(): boolean;
  }

  export function createFrame(w: number, h: number, ox?: number, oy?: number): FxFrame;
  export function clearFrame(f: FxFrame): FxFrame;
  export function createFx(mod: unknown, o?: FxOptions): FxInstance;
  export function composite(
    f: FxFrame,
    out: Uint8ClampedArray | Buffer,
    bg?: number | null,
    lightK?: number
  ): void;
}

declare module 'pixelfx/fx/*' {
  const mod: { meta?: FxMeta; create?: (opts: FxOptions) => unknown };
  export = mod;
}
