export class Bus<Events> {
  private listeners = new Map<keyof Events, Set<(data: never) => void>>()
  on<K extends keyof Events>(name: K, fn: (data: Events[K]) => void) {
    let group = this.listeners.get(name)
    if (!group) this.listeners.set(name, (group = new Set()))
    group.add(fn)
    return () => {
      group.delete(fn)
    }
  }
  emit<K extends keyof Events>(name: K, data: Events[K]) {
    this.listeners.get(name)?.forEach((fn) => fn(data as never))
  }
}
