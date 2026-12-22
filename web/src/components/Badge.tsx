import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '../lib/cn';

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  info: 'bg-blue-50 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300',
  success: 'bg-green-50 text-green-800 dark:bg-green-500/15 dark:text-green-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  danger: 'bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-300',
};

interface BadgeProps extends ComponentPropsWithoutRef<'span'> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', variantClasses[variant], className)}
      {...rest}
    >
      {children}
    </span>
  );
}