import { forwardRef, type InputHTMLAttributes, type ReactNode, useState } from 'react'
import { CircleAlert, Eye, EyeOff, Info } from 'lucide-react'
import clsx from 'classnames'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  prefix?: ReactNode
  error?: string
  /** Non-error helper text shown under the field (info or warning). */
  message?: string
  messageState?: 'info' | 'warning'
  variant?: 'light' | 'dark' | 'panel'
}

const TextField = forwardRef<HTMLInputElement, Props>(
  ({ label, prefix, type = 'text', error, message, messageState = 'info', className, variant = 'light', ...rest }, ref) => {
    const [isPasswordVisible, setPasswordVisible] = useState(false)
    const isPassword = type === 'password'
    const inputType = isPassword ? (isPasswordVisible ? 'text' : 'password') : type
    const isPanel = variant === 'panel'
    const isDark = variant === 'dark' || isPanel

    return (
      <label className="grid gap-2">
        {label && (
          <span className={`font-manrope text-sm ${isPanel ? 'text-white' : isDark ? 'text-neutral-400' : 'text-neutral-700'}`}>
            {label}
          </span>
        )}
        <div
          className={clsx(
            'flex items-center',
            isPanel
              ? 'h-[52px] rounded-lg bg-[#302F35] border border-transparent text-white focus-within:border-white/30'
              : isDark
              ? 'h-10 sm:h-11 rounded-lg bg-white/5 border border-white/10 text-white focus-within:border-white/20'
              : 'h-12 rounded-xl bg-white ring-1 ring-neutral-300 focus-within:ring-neutral-500 text-black',
            error && (isDark ? 'border-red-400' : 'ring-red-500'),
          )}
        >
          {prefix && (
            <>
              <span className="font-manrope px-3 text-sm select-none text-neutral-400">
                {prefix}
              </span>
              {isDark && <span className="h-6 w-px bg-white/10" />}
            </>
          )}
          <input
            ref={ref}
            type={inputType}
            className={clsx(
              'flex-1 bg-transparent outline-none px-3 text-sm',
              isDark ? 'text-white placeholder:text-neutral-500' : 'text-black placeholder:text-neutral-500',
              className
            )}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
              onClick={() => setPasswordVisible((v) => !v)}
              className={`px-3 ${isDark ? 'text-neutral-400 hover:text-neutral-300' : 'text-neutral-400 hover:text-neutral-600'}`}
            >
              {isPasswordVisible ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
        {error ? (
          <span role="alert" className="font-manrope text-xs text-red-400 flex items-center gap-1.5">
            <CircleAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {error}
          </span>
        ) : (
          message && (
            <span
              className={clsx(
                'font-manrope text-xs flex items-center gap-1.5',
                messageState === 'warning' ? 'text-yellow-400' : 'text-blue-400',
              )}
            >
              {messageState === 'warning' ? (
                <CircleAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              {message}
            </span>
          )
        )}
      </label>
    )
  },
)

export default TextField


