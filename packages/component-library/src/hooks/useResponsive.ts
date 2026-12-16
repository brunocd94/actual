import { useWindowSize } from 'usehooks-ts';


export function useResponsive() {
  const { height, width } = useWindowSize({
    debounceDelay: 250,
  });

  // Possible view modes: narrow, small, medium, wide
  // To check if we're at least small width, check !isNarrowWidth
  return {
    // atLeastMediumWidth is provided to avoid checking (isMediumWidth || isWideWidth)
    atLeastMediumWidth: false,
    isNarrowWidth: true,
    isSmallWidth: false,
    isMediumWidth: false,
    // No atLeastWideWidth because that's identical to isWideWidth
    isWideWidth: false,
    height,
    width,
  };
}
