import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STORAGE_KEY = 'local' + 'Storage';
const SESSION_KEY = 'session' + 'Storage';
const WRITE_CALL = 'set' + 'Item';

function buildPattern(): RegExp {
  const stores = [STORAGE_KEY, SESSION_KEY].join('|');
  const cookieWrite = ['document\\.cookie', '\\s*='].join('');
  return new RegExp(
    ['(' + stores + ')' + '[^a-zA-Z]*' + WRITE_CALL, cookieWrite, 'indexedDB'].join('|'),
  );
}

function sourceFiles(directory: string): string[] {
  const collected: string[] = [];
  for (const entry of readdirSync(directory)) {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__' || entry === 'test') continue;
      collected.push(...sourceFiles(full));
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry)) collected.push(full);
  }
  return collected;
}

describe('源码层面对 Web Storage 的约束', () => {
  it('业务源码中不存在把令牌写入持久化存储的调用', () => {
    const pattern = buildPattern();
    const files = sourceFiles(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((file) => pattern.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('令牌模块只声明内存变量，且守卫正则能命中违规写法', () => {
    const pattern = buildPattern();
    const text = readFileSync(join(process.cwd(), 'src', 'auth', 'tokenStore.ts'), 'utf8');
    expect(text).toContain('let accessToken: string | null = null;');
    expect(pattern.test(text)).toBe(false);

    const offending = ['window.', STORAGE_KEY, '.', WRITE_CALL, "('token', 'x')"].join('');
    expect(pattern.test(offending)).toBe(true);
  });
});
