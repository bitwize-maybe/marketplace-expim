import { useState } from 'react';
import { OperationForm, type EntryProps } from './OperationForm';
import type { OperationKind } from './model';

export function Entry(props: EntryProps) {
  const [kind, setKind] = useState<OperationKind>('receipts');
  return <section id="entry" className="entry">
    <header>
      <small>04 / ВВОД ДАННЫХ</small>
      <h2>Новая операция</h2>
    </header>
    <OperationForm key={kind} {...props} kind={kind} setKind={setKind} />
  </section>;
}
