import { LoadComponent } from '#components/util/LoadComponent';

import type * as NarrowComponents from './narrow';

const loadNarrow = () =>
  import(/* webpackChunkName: "narrow-components" */ './narrow');

export function NarrowAlternate({
  name,
}: {
  name: keyof typeof NarrowComponents;
}) {
  return <LoadComponent name={name} importer={loadNarrow} />;
}
