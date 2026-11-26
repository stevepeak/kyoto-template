import { Search } from 'lucide-react'
import type { ReactElement } from 'react'

type SearchInputProps = {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly placeholder: string
  /** Accessible name, e.g. "Search songs". */
  readonly label: string
  readonly className?: string
}

/** A search box with a leading magnifier icon. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className = '',
}: SearchInputProps): ReactElement {
  return (
    <label className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="w-full rounded-full border border-input bg-background py-1.5 pr-3 pl-9 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:bg-primary/5"
      />
    </label>
  )
}
