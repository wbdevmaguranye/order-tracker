import { format, parseISO } from 'date-fns';

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const formatMoney = (n: number) => money.format(n);

export const formatDate = (iso: string) => format(parseISO(iso), 'd MMM yyyy');
export const formatDateTime = (iso: string) => format(parseISO(iso), 'd MMM yyyy, HH:mm');