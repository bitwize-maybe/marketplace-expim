import { useForm } from '@tanstack/react-form';
import { feeNames, type Fee } from '../../entities/accounting';
import type { Catalog } from '../../entities/catalog';
import { fees, operationOptions, useSaveOperation, type OperationKind, type Saved } from './model';
import { schema } from './validation';

export interface EntryProps {
  catalog: Catalog;
  initialDate: string;
  onSaved: (item: Saved) => void;
}

interface FormProps extends EntryProps {
  kind: OperationKind;
  setKind: (kind: OperationKind) => void;
}

export function OperationForm({ catalog, initialDate, onSaved, kind, setKind }: FormProps) {
  const sale = kind === 'sales';
  const options = operationOptions(catalog, kind);
  const mutation = useSaveOperation(kind, catalog, onSaved);
  const form = useForm({
    defaultValues: {
      id: String(options[0]?.id ?? ''), day: initialDate, quantity: '1',
      price: '', commission: '', logistics: '', advertising: '',
    },
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await mutation.mutateAsync(value);
        formApi.reset();
      } catch {
        return;
      }
    },
  });
  const amountFields: ('price' | Fee)[] = sale ? ['price', ...fees] : ['price'];
  const priceLabel = sale ? 'Цена за единицу' : 'Закупочная цена за единицу';

  return <>
    <div className="switch">
      {(['receipts', 'sales'] as const).map(option => (
        <button key={option} type="button" aria-pressed={kind === option} disabled={mutation.isPending} onClick={() => setKind(option)}>
          {option === 'sales' ? 'Продажа' : 'Приход'}
        </button>
      ))}
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (!mutation.isPending) void form.handleSubmit();
    }}>
      <fieldset disabled={mutation.isPending}>
        <form.Field name="id">{field => (
          <label>
            {sale ? 'Предложение площадки' : 'Товар'}
            <select name={field.name} value={field.state.value} onChange={event => field.handleChange(event.target.value)} required>
              {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
        )}</form.Field>
        {(['day', 'quantity'] as const).map(name => (
          <form.Field key={name} name={name}>{field => (
            <label>
              {name === 'day' ? 'Дата операции' : 'Количество, шт.'}
              <input
                {...(name === 'day' ? { type: 'date' } : { type: 'number', step: 1, min: 1, max: 2147483647 })}
                name={name} value={field.state.value} onChange={event => field.handleChange(event.target.value)} required
              />
              {field.state.meta.errors.map(error => error?.message).join(' ')}
            </label>
          )}</form.Field>
        ))}
        {amountFields.map(name => (
          <form.Field key={name} name={name}>{field => (
            <label>
              {name === 'price' ? priceLabel : feeNames[name]}, ₽
              <input
                name={name} inputMode="decimal" required={name === 'price'} placeholder={name === 'price' ? '0,00' : '0'}
                value={field.state.value} onChange={event => field.handleChange(event.target.value)}
              />
              {field.state.meta.errors.length > 0 && <span role="alert">{field.state.meta.errors.map(error => error?.message).join(' ')}</span>}
            </label>
          )}</form.Field>
        ))}
      </fieldset>
      <button className="primary" disabled={mutation.isPending}>
        {mutation.isPending ? 'Сохраняем…' : sale ? 'Записать продажу' : 'Записать приход'}
      </button>
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </form>
  </>;
}
