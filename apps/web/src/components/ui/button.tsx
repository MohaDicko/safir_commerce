import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1260EC] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-[#0D5BD7] text-white shadow-sm shadow-[#0D5BD7]/20 hover:bg-[#0A4AB2]',
        destructive: 'bg-red-600 text-white shadow-xs hover:bg-red-700',
        outline:
          'border border-[var(--tdm-border)] bg-[var(--tdm-surface)] text-[var(--tdm-text)] hover:bg-[var(--tdm-surface-muted)]',
        secondary:
          'bg-[#EEF4FC] text-[#0D5BD7] border border-[#D8E6F8] hover:bg-[#e1ecfa]',
        ghost: 'hover:bg-[var(--tdm-surface-muted)] text-[var(--tdm-text)]',
        link: 'text-[#0D5BD7] underline-offset-4 hover:underline',
        success: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700',
        orange: 'bg-[#F7931E] text-white shadow-sm shadow-[#F7931E]/25 hover:bg-[#e08112]',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-10 rounded-xl px-5 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
