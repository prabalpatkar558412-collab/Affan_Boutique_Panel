import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function Button({
  className,
  variant = 'primary',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger' | 'gold';
}) {
  return <button className={twMerge(clsx('button', variant, className))} {...props} />;
}
