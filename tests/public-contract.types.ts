// Compile-only: tsc must reject these invalid public operands. Never execute this file.
import { createClock, parse, round, formatInterchange, type ClockPort, type Reading } from '@nuxt-layers/clock/core'
const port: ClockPort = { now: () => '2026-11-05T00:00:00Z' }
const clock = createClock({}, port)
const reading: Reading = clock.read()
void reading
// @ts-expect-error only explicit supported kinds
parse('timestamp', '2026-11-05')
// @ts-expect-error no numeric coercion
parse('date', 20261105)
// @ts-expect-error unsupported rounding unit
round({kind:'time',value:'12:00:00'},'week')
// @ts-expect-error unknown interchange format
formatInterchange({kind:'instant',value:port.now()},'jwt')
// @ts-expect-error asynchronous provider is incompatible
createClock({}, {now:async () => port.now()})
// @ts-expect-error invalid hour cycle
createClock({hourCycle:'h25'})
