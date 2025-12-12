import { Container } from '../container';

class TestService {
  getValue(): string {
    return 'test-value';
  }
}

describe('Container', () => {
  let container: Container;

  beforeEach(() => {
    container = new Container();
  });

  it('should register a service', () => {
    container.register('TestService', TestService);
    expect(container.has('TestService')).toBe(true);
  });

  it('should resolve a singleton service', () => {
    container.register('TestService', TestService, true);
    const instance1 = container.resolve<TestService>('TestService');
    const instance2 = container.resolve<TestService>('TestService');
    expect(instance1).toBe(instance2);
  });

  it('should resolve non-singleton services as new instances', () => {
    container.register('TestService', TestService, false);
    const instance1 = container.resolve<TestService>('TestService');
    const instance2 = container.resolve<TestService>('TestService');
    expect(instance1).not.toBe(instance2);
  });

  it('should throw error for unregistered service', () => {
    expect(() => container.resolve('NonExistent')).toThrow();
  });

  it('should clear all services', () => {
    container.register('TestService', TestService);
    container.clear();
    expect(container.has('TestService')).toBe(false);
  });
});
