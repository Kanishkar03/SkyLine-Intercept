// The active prefix is dense. Release swaps the final entry into the vacant slot.
export class Pool<T> {
  readonly items: T[]
  count = 0
  constructor(capacity: number, create: () => T) {
    this.items = Array.from({ length: capacity }, create)
  }
  take(): T | undefined {
    if (this.count < this.items.length) return this.items[this.count++]
  }
  release(index: number) {
    if (index < 0 || index >= this.count) throw new RangeError('Inactive pool slot')
    const last = --this.count
    const entry = this.items[index]
    this.items[index] = this.items[last]
    this.items[last] = entry
  }
  reset() {
    this.count = 0
  }
}
