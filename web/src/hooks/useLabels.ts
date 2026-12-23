import { useState } from 'react';
import type { SelectOption } from '../components/STSearchSelect';
import { useAsync } from './useAsync';

// Shown in a chip until its label has arrived.
export const LABEL_PENDING = '…';

// Labels for the ids in a filter, such as customer or product names. The URL holds only ids, so the
// labels of values picked in a list are remembered as they are picked (learn), and any others, as after
// a refresh or from a shared link, are fetched with `loadByIds`.
export function useLabels(ids: number[], loadByIds: (ids: number[]) => Promise<{ id: number; label: string }[]>) {
  const [learned, setLearned] = useState<ReadonlyMap<number, string>>(new Map());
  const missing = ids.filter(id => !learned.has(id));
  const fetched = useAsync(
    () => (missing.length > 0 ? loadByIds(missing) : Promise.resolve([])),
    [missing.join(',')],
  );

  const labels = new Map(learned);
  for (const { id, label } of fetched.data ?? []) if (!labels.has(id)) labels.set(id, label);

  return {
    // The ids as chips for a pick list.
    options: (): SelectOption[] => ids.map(id => ({ value: String(id), label: labels.get(id) ?? LABEL_PENDING })),
    learn: (picked: SelectOption[]) =>
      setLearned(prev => {
        const next = new Map(prev);
        for (const o of picked) if (o.label !== LABEL_PENDING) next.set(Number(o.value), o.label);
        return next;
      }),
  };
}
