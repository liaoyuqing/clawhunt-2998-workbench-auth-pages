/**
 * Web Storage for the test process.
 *
 * Node 24+ exposes its own `localStorage` global (undefined without a storage
 * file), and the DOM environment copies a window whose storage getter then
 * resolves against the wrong receiver, so `window.localStorage` comes up empty
 * inside the tests. Installing a spec-shaped Storage keeps the AC4 assertion
 * running against the same API the application code uses. The authoritative
 * check is the real-browser run recorded in docs/checks/ac4-browser-storage.log.
 */
class MemoryStorage implements Storage {
  private readonly entries = new Map<string, string>();

  get length(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  getItem(key: string): string | null {
    const value = this.entries.get(String(key));
    return value === undefined ? null : value;
  }

  key(index: number): string | null {
    const keys = Array.from(this.entries.keys());
    return index >= 0 && index < keys.length ? keys[index] : null;
  }

  removeItem(key: string): void {
    this.entries.delete(String(key));
  }

  setItem(key: string, value: string): void {
    this.entries.set(String(key), String(value));
  }
}

export function installWebStorage(): void {
  const target = globalThis as unknown as Record<string, unknown>;
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    if (typeof target[name] === 'undefined') {
      Object.defineProperty(target, name, {
        value: new MemoryStorage(),
        configurable: true,
        writable: true,
      });
    }
  }
}
