export function createSceneController(factories) {
  const cache = new Map();
  let current, name;
  return {
    select(id) {
      if (!Object.hasOwn(factories, id)) throw new Error(`Unknown scene: ${id}`);
      if (!cache.has(id)) cache.set(id, factories[id]());
      const next = cache.get(id);
      if (current) current.root.visible = false;
      next.root.visible = true;
      current = next; name = id;
      return current;
    },
    update(time) { return current.update(time); },
    get current() { return current; },
    get name() { return name; },
  };
}
