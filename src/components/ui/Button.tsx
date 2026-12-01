import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'md' | 'sm'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: ReactNode
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-navy text-white border border-navy hover:bg-navy-dark disabled:bg-[#9a9cc9] disabled:border-[#9a9cc9]',
  secondary: 'bg-white text-navy border border-navy hover:bg-lavender disabled:text-[#9a9cc9] disabled:border-[#c5c6e2]',
  danger: 'bg-[#D32F2F] text-white border border-[#D32F2F] hover:bg-[#b71c1c] disabled:opacity-50',
  ghost: 'bg-transparent text-navy border border-transparent hover:bg-lavender',
}

const SIZES: Record<Size, string> = {
  md: 'h-[2.625rem] px-5 text-[0.9375rem]',
  sm: 'h-9 px-4 text-sm',
}

export function Button({ variant = 'primary', size = 'md', icon, className = '', children, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-normal whitespace-nowrap transition-colors ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}
