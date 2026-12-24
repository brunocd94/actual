import {
  addHomeView,
  moveHomeView,
  parseHomeLayout,
  removeHomeView,
  resolveHomeLayout,
} from './homeLayout';

const views = [
  { id: 'a', isDefault: true },
  { id: 'b', isDefault: true },
  { id: 'c', isDefault: false },
];

describe('home layout', () => {
  it('shows the default views when nothing was saved', () => {
    expect(resolveHomeLayout(parseHomeLayout(undefined), views)).toEqual({
      visible: ['a', 'b'],
      hidden: ['c'],
    });
  });

  it('keeps the saved order and drops views that no longer exist', () => {
    const saved = parseHomeLayout(
      '{"visible":["c","gone","a"],"hidden":["b"]}',
    );

    expect(resolveHomeLayout(saved, views)).toEqual({
      visible: ['c', 'a'],
      hidden: ['b'],
    });
  });

  it('moves, removes and adds views', () => {
    let layout = resolveHomeLayout(parseHomeLayout(''), views);
    layout = moveHomeView(layout, 'b', -1);
    layout = removeHomeView(layout, 'a');
    layout = addHomeView(layout, 'c');

    expect(layout).toEqual({ visible: ['b', 'c'], hidden: ['a'] });
    expect(moveHomeView(layout, 'b', -1)).toBe(layout);
  });
});
