import { ShrutiTicks } from './shruti-ticks'

/** The hero's right panel: a chord line over the 22-shruti bar. */
export function HeroPanel() {
  return (
    <div
      aria-hidden="true"
      className="bg-card border-border flex min-w-0 flex-1 flex-col gap-8 rounded-[28px] border p-6 sm:p-12"
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-primary font-bold whitespace-pre">
          {'D             G        A'}
        </span>
        <span className="font-(family-name:--font-display) text-[26px] leading-tight sm:text-[34px]">
          Om namah shivaya
        </span>
        <span className="text-muted-foreground font-(family-name:--font-deva) text-xl">
          ॐ नमः शिवाय
        </span>
      </div>
      <div className="h-36">
        <ShrutiTicks size="lg" labels />
      </div>
      <div className="border-border text-muted-foreground flex flex-wrap justify-between gap-3 border-t pt-5 text-[15px]">
        <span>22 shrutis · 7 svaras</span>
        <span>Shruti box tuned to D</span>
      </div>
    </div>
  )
}
