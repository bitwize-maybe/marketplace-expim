const rub = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const money = (kopecks: number) => rub.format(kopecks / 100);
export const margin = (percent: number | string | null) => percent == null ? '—' : `${Number(percent).toLocaleString('ru-RU')} %`;
export const date = (iso: string) => iso.split('-').reverse().join('.');
