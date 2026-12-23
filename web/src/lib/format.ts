import { format, parseISO } from 'date-fns';

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const formatMoney = (n: number) => money.format(n);

export const formatCount = (n: number) => n.toLocaleString('en-GB');

// "1 order", "3,984 orders".
export const formatCountOf = (n: number, one: string, many: string) => `${formatCount(n)} ${n === 1 ? one : many}`;

export const formatDate = (iso: string) => format(parseISO(iso), 'd MMM yyyy');
export const formatDateTime = (iso: string) => format(parseISO(iso), 'd MMM yyyy, HH:mm');