/**
 * 通用对象池：复用 PixelFX 粒子/刀光、伤害飘字、残影与投射物，避免战斗中 GC 抖动。
 */
export class ObjectPool<T> {
  private freeList: T[] = [];
  private factory: () => T;
  private onReset?: (item: T) => void;

  constructor(factory: () => T, initialSize = 0, onReset?: (item: T) => void) {
    this.factory = factory;
    this.onReset = onReset;
    for (let i = 0; i < initialSize; i += 1) {
      this.freeList.push(this.factory());
    }
  }

  public acquire(): T {
    if (this.freeList.length > 0) {
      return this.freeList.pop()!;
    }
    return this.factory();
  }

  public release(item: T): void {
    if (this.onReset) {
      this.onReset(item);
    }
    this.freeList.push(item);
  }
}
