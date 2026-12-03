/**
 * 单页哈希路由展馆作用域生命周期管理器
 * 在展馆挂载期间自动收集动画帧、事件监听、IntersectionObserver、音频与 WebGL 资源销毁回调，
 * 切馆时一键彻底回收，确保零内存泄漏与零幽灵后台循环
 */

export type CleanupFn = () => void;

export class PavilionScope {
  private cleanups: CleanupFn[] = [];
  private disposed = false;

  public isDisposed(): boolean {
    return this.disposed;
  }

  public add(fn: CleanupFn): void {
    if (this.disposed) {
      fn();
      return;
    }
    this.cleanups.push(fn);
  }

  /** 注册全局或容器事件，销毁时自动移除 */
  public listen<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    listener: (ev: WindowEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions
  ): void;
  public listen<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    listener: (ev: DocumentEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions
  ): void;
  public listen(
    target: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    target.addEventListener(type, listener, options);
    this.add(() => target.removeEventListener(type, listener, options));
  }

  /** 按逆序执行全部销毁钩子，容错处理单个回调异常 */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = this.cleanups.length - 1; i >= 0; i--) {
      try {
        this.cleanups[i]();
      } catch {
        // 忽略单个清理回调异常，保证其余资源继续回收
      }
    }
    this.cleanups.length = 0;
  }
}

let currentScope: PavilionScope | null = null;

/** 在指定展馆作用域内执行初始化函数 */
export function runInScope<T>(scope: PavilionScope, fn: () => T): T {
  const prev = currentScope;
  currentScope = scope;
  try {
    return fn();
  } finally {
    currentScope = prev;
  }
}

/** 任意子引擎在挂载期间调用此方法，即可将自身释放逻辑自动绑定至当前展馆生命周期 */
export function registerScopeCleanup(fn: CleanupFn): void {
  currentScope?.add(fn);
}

/** 获取当前活跃的展馆生命周期作用域 */
export function getActiveScope(): PavilionScope | null {
  return currentScope;
}
