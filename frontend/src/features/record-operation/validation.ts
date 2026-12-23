import { z } from 'zod';

export function kopecks(value: string) {
  const [whole, fraction = ''] = (value || '0').replace(',', '.').split('.');
  return Number(whole + fraction.padEnd(2, '0'));
}
const amount = z.string().regex(/^\d+([.,]\d{1,2})?$/, 'Введите сумму в рублях с точностью до копейки.')
  .refine(value => Number.isSafeInteger(kopecks(value)), 'Сумма слишком велика.');
const fee = z.union([z.literal(''), amount]);
export const schema = z.object({
  id: z.string().regex(/^[1-9]\d*$/, 'Выберите товар или предложение площадки.'),
  day: z.iso.date('Укажите дату операции.'),
  quantity: z.string().regex(/^\d+$/, 'Введите целое количество.').refine(v => Number(v) >= 1 && Number(v) <= 2147483647, 'Количество должно быть от 1 до 2147483647.'),
  price: amount, commission: fee, logistics: fee, advertising: fee,
});
export type Values = z.infer<typeof schema>;
