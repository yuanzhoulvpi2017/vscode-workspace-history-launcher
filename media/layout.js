'use strict';

// Shared by both webviews. Favorites and status are views over the same
// projects, so they never remove an item from its type or location.
const LaunchpadLayout = {
  groups(visible, options) {
    const { filter, showAll, includeWorkspaces, locations, compareRecent } = options;
    const groups = new Map();
    if (filter === 'workspace' || filter === 'pinned') {
      if (visible.length) groups.set(filter === 'workspace' ? 'workspaces' : 'pinned', visible);
      return groups;
    }
    const add = (id, items) => { if (showAll || items.length) groups.set(id, items); };
    add('pinned', visible.filter(p => p.pinned));
    add('open', visible.filter(p => p.open));
    add('recent', visible.filter(p => !p.open && p.lastOpenedAt).sort(compareRecent).slice(0, 12));
    if (includeWorkspaces) add('workspaces', visible.filter(p => p.isWorkspace));
    const byLocation = new Map();
    for (const project of visible) {
      const id = project.kind === 'local' ? 'local' : 'host:' + project.host;
      if (!byLocation.has(id)) byLocation.set(id, []);
      byLocation.get(id).push(project);
    }
    for (const id of locations) {
      if (byLocation.has(id)) groups.set(id, byLocation.get(id));
    }
    return groups;
  },

  columns(width, height) {
    const gap = 12;
    const aspect = width / Math.max(1, height);
    const preferred = Math.max(236, Math.min(286, 280 - (aspect - 0.8) * 36));
    const fitting = Math.floor((width + gap) / (214 + gap));
    const ideal = Math.round((width + gap) / (preferred + gap));
    return Math.max(1, Math.min(fitting, ideal));
  }
};

if (typeof module !== 'undefined') module.exports = LaunchpadLayout;
