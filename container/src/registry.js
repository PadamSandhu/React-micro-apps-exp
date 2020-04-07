import { assertValidMicroApp } from '../../shared/lifecycle';

export function createAppRegistry(initialApps = []) {
  const apps = new Map();

  function register(app) {
    const validated = assertValidMicroApp(app);
    apps.set(validated.id, validated);
    return validated;
  }

  function get(appId) {
    return apps.get(appId) || null;
  }

  function has(appId) {
    return apps.has(appId);
  }

  function list() {
    return Array.from(apps.keys());
  }

  if (Array.isArray(initialApps)) {
    initialApps.forEach(register);
  }

  return {
    register,
    get,
    has,
    list
  };
}
