export type HomeLayout = {
  visible: string[];
  hidden: string[];
};

export function parseHomeLayout(value: string | undefined): HomeLayout {
  try {
    const parsed: unknown = JSON.parse(value ?? '');
    if (parsed && typeof parsed === 'object') {
      const { visible, hidden } = parsed as Partial<HomeLayout>;
      return {
        visible: Array.isArray(visible) ? visible : [],
        hidden: Array.isArray(hidden) ? hidden : [],
      };
    }
  } catch {
    // Nothing saved yet.
  }
  return { visible: [], hidden: [] };
}

// Merges what was saved with the views that exist now. A view the user has
// never arranged goes to the end when it is shown by default.
export function resolveHomeLayout(
  saved: HomeLayout,
  views: Array<{ id: string; isDefault: boolean }>,
): HomeLayout {
  const known = new Set(views.map(view => view.id));
  const arranged = saved.visible.filter(id => known.has(id));
  const added = views
    .filter(
      view =>
        view.isDefault &&
        !saved.visible.includes(view.id) &&
        !saved.hidden.includes(view.id),
    )
    .map(view => view.id);
  const visible = [...arranged, ...added];

  return {
    visible,
    hidden: views.map(view => view.id).filter(id => !visible.includes(id)),
  };
}

export function moveHomeView(
  layout: HomeLayout,
  id: string,
  direction: -1 | 1,
): HomeLayout {
  const from = layout.visible.indexOf(id);
  const to = from + direction;
  if (from === -1 || to < 0 || to >= layout.visible.length) {
    return layout;
  }
  const visible = [...layout.visible];
  [visible[from], visible[to]] = [visible[to], visible[from]];
  return { ...layout, visible };
}

export function removeHomeView(layout: HomeLayout, id: string): HomeLayout {
  return {
    visible: layout.visible.filter(item => item !== id),
    hidden: [...layout.hidden.filter(item => item !== id), id],
  };
}

export function addHomeView(layout: HomeLayout, id: string): HomeLayout {
  return {
    visible: [...layout.visible.filter(item => item !== id), id],
    hidden: layout.hidden.filter(item => item !== id),
  };
}
