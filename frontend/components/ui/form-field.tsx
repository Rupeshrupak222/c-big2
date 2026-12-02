'use client'

import React from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function FieldError({ message, className }: { message?: string; className?: string }) {
  if (!message) return null
  return (
    <p
      role="alert"
      className={cn(
        'mt-1 flex items-start gap-1 text-xs font-medium text-red-600 dark:text-red-400',
        className
      )}
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
      <span>{message}</span>
    </p>
  )
}

export function FormField({
  label,
  error,
  required,
  hint,
  field,
  className,
  labelClassName,
  children,
}: {
  label: string
  error?: string
  required?: boolean
  hint?: string
  field?: string
  className?: string
  labelClassName?: string
  children: React.ReactNode
}) {
  return (
    <div data-field={field} className={cn('space-y-1.5', className)}>
      <label className={cn('block text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400', labelClassName)}>
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <FieldError message={error} />
      ) : hint ? (
        <p className="text-[11px] text-gray-500 dark:text-gray-400">{hint}</p>
      ) : null}
    </div>
  )
}
