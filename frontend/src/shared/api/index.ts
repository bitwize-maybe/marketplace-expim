import { date } from '../format';

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch(() => { throw new Error('Нет связи с сервером. Проверьте подключение.'); });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const shortage = typeof body.detail === 'string' && body.detail.match(/^Product (\d+) is short (\d+) unit\(s\) on ([\d-]+)\./);
    if (shortage) throw new Error(`Недостаточно товара №${shortage[1]} на ${date(shortage[3])}: не хватает ${shortage[2]} шт. Операция не сохранена.`);
    if (response.status === 422) throw new Error('Проверьте даты, количество и суммы. Значения не прошли проверку.');
    if (response.status === 404) throw new Error('Запись не найдена. Обновите страницу.');
    throw new Error(`Сервер не смог обработать запрос (${response.status}).`);
  }
  return response.json();
}
