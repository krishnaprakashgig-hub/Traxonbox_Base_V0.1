// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ServiceConstructor<T> = new (...args: any[]) => T;

export interface ServiceDefinition<T> {
  constructor: ServiceConstructor<T>;
  singleton: boolean;
}

export class Container {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private services: Map<string, ServiceDefinition<any>> = new Map();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private singletons: Map<string, any> = new Map();

  register<T>(key: string, constructor: ServiceConstructor<T>, singleton = true): void {
    this.services.set(key, { constructor, singleton });
  }

  resolve<T>(key: string): T {
    const definition = this.services.get(key);
    if (!definition) {
      throw new Error(`Service ${key} not found in container`);
    }

    if (definition.singleton) {
      if (!this.singletons.has(key)) {
        const instance = new definition.constructor();
        this.singletons.set(key, instance);
      }
      return this.singletons.get(key);
    }

    return new definition.constructor();
  }

  has(key: string): boolean {
    return this.services.has(key);
  }

  clear(): void {
    this.services.clear();
    this.singletons.clear();
  }
}

export const appContainer = new Container();
