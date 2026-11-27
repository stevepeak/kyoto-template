import { ShrutiTicks } from './shruti-ticks'

/** "Shruti" + gold "Book" over the 22-tick bar. */
export function Wordmark({ ticks = true }: { ticks?: boolean }) {
  return (
    <span className="flex flex-col gap-1.5">
      <span className="font-(family-name:--font-display) text-2xl leading-none font-bold sm:text-[28px]">
        Shruti<span className="text-primary font-normal">Book</span>
      </span>
      {ticks && <ShrutiTicks />}
    </span>
  )
}
