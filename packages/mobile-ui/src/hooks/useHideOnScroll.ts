import { useEffect, useState } from 'react';

// Small movements of a finger resting on the screen don't count.
const THRESHOLD = 8;

// True while the content is being scrolled down, false again once it is
// scrolled up, reaches the top or the screen changes.
export function useHideOnScroll(screen: string) {
  const [hiddenOn, setHiddenOn] = useState<string | null>(null);

  useEffect(() => {
    const positions = new WeakMap<Element, number>();

    function onScroll(event: Event) {
      const target =
        event.target instanceof Element
          ? event.target
          : document.documentElement;
      const top = target.scrollTop;
      const moved = top - (positions.get(target) ?? 0);
      if (top > THRESHOLD && moved > THRESHOLD) {
        setHiddenOn(screen);
      } else if (top <= THRESHOLD || moved < -THRESHOLD) {
        setHiddenOn(null);
      } else {
        return;
      }
      positions.set(target, top);
    }

    // Scrolling doesn't bubble, so it is caught on the way down.
    document.addEventListener('scroll', onScroll, true);
    return () => document.removeEventListener('scroll', onScroll, true);
  }, [screen]);

  return hiddenOn === screen;
}
