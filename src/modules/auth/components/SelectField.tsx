import { forwardRef, type SelectHTMLAttributes } from 'react'
import { ChevronDown, CircleAlert } from 'lucide-react'
import clsx from 'classnames'

type Option = { value: string; label: string }

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> & {
  label: string
  options: readonly Option[]
  placeholder: string
  error?: string
}

/** Dark panel select matching `TextField variant="panel"`. */
const SelectField = forwardRef<HTMLSelectElement, Props>(
  ({ label, options, placeholder, error, className, ...rest }, ref) => (
    <label className="grid gap-2">
      <span className="font-manrope text-sm text-white">{label}</span>
      <div
        className={clsx(
          'relative h-[52px] rounded-lg border bg-[#302F35] text-white focus-within:border-white/30',
          error ? 'border-red-400' : 'border-transparent',
        )}
      >
        <select
          ref={ref}
          defaultValue=""
          aria-invalid={error ? true : undefined}
          className={clsx(
            'h-full w-full cursor-pointer appearance-none bg-transparent px-4 pr-10 font-manrope text-sm font-semibold text-white outline-none invalid:text-neutral-300',
            className,
          )}
          {...rest}
        >
          <option value="" disabled className="bg-[#302F35]">
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-[#302F35]">
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2" aria-hidden />
      </div>
      {error && (
        <span role="alert" className="font-manrope flex items-center gap-1.5 text-xs text-red-400">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
    </label>
  ),
)

export default SelectField
