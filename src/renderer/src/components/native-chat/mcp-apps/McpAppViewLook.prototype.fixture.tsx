// PROTOTYPE, throwaway (wayfinder ticket "How an MCP App view looks in the chat").
// Three structurally different placements of an MCP App view in the native chat, each in four states.
// Browse: pnpm dev:fixtures, then /fixtures?id=native-chat/mcp-apps/McpAppViewLook.prototype:switcher&variant=A
import { useEffect, useState } from 'react'
import {
  ArrowRightLeft,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Maximize2,
  PictureInPicture2,
  Ban,
  X
} from 'lucide-react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { NativeChatToolLine } from '../tools/lines/NativeChatToolLine'
import {
  NATIVE_CHAT_APPEARANCE_ROOT_CLASS,
  nativeChatAppearanceStyle
} from '../appearance/native-chat-appearance-style'
import type {
  NativeChatToolCallBlock,
  NativeChatToolResultBlock
} from '../../../../../shared/native-chat/native-chat-types'

type ViewState = 'loading' | 'ready' | 'error' | 'trace'
type Trace = { tool: string; outcome: 'ok' | 'refused' | 'failed'; detail: string }

const CALL: NativeChatToolCallBlock = {
  type: 'tool-call',
  name: 'mcp__acme-charts__show_sales_chart',
  mcpIdentity: { server: 'acme-charts', tool: 'show_sales_chart' },
  state: 'completed',
  durationMs: 840,
  input: { region: 'EMEA', quarter: 'Q3' }
}
const RESULT: NativeChatToolResultBlock = {
  type: 'tool-result',
  output: '{"region":"EMEA","quarter":"Q3","total":1284000}'
}
const TRACES: Trace[] = [
  { tool: 'filter_sales', outcome: 'ok', detail: '120 ms' },
  { tool: 'export_csv', outcome: 'failed', detail: 'Server error: quota exceeded' },
  { tool: 'delete_report', outcome: 'refused', detail: 'Not available to views' }
]

/** Stands in for the server's HTML: foreign styling on purpose, it is not Orca's UI. */
function FakeServerPage({ tall }: { tall?: boolean }): React.JSX.Element {
  const bars = [42, 68, 55, 90, 74, 61, 83]
  return (
    <div className="bg-white p-4 font-[Georgia,serif] text-[#1d2a44]">
      <div className="mb-1 text-sm font-bold">EMEA sales · Q3</div>
      <div className="mb-3 text-xs text-[#5b6b8a]">Total 1,284,000 € · click a bar to filter</div>
      <div className="flex h-28 items-end gap-2">
        {bars.map((h, i) => (
          <div key={i} className="flex-1 rounded-t bg-[#3b6fd8]" style={{ height: `${h}%` }} />
        ))}
      </div>
      {tall ? (
        <div className="mt-3 space-y-1 text-xs">
          {[
            'Italy',
            'France',
            'Germany',
            'Spain',
            'Netherlands',
            'Poland',
            'Sweden',
            'Austria'
          ].map((c, i) => (
            <div key={c} className="flex justify-between border-b border-[#e3e8f2] py-1">
              <span>{c}</span>
              <span>{(212 - i * 17).toLocaleString('en')} k€</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Skeleton({ height }: { height: number }): React.JSX.Element {
  return (
    <div
      role="status"
      aria-label="Loading view"
      className="w-full animate-pulse rounded-md bg-muted/30"
      style={{ height }}
    />
  )
}

/** The reason a view did not mount, with its one fix where Orca has one. */
function ViewUnavailable({ className }: { className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex items-center gap-2 text-xs text-chat-foreground-faint', className)}>
      <CircleAlert className="size-3.5 shrink-0 text-destructive/70" />
      <span className="min-w-0 truncate">View unavailable: acme-charts needs you to sign in.</span>
      <Button variant="outline" size="xs" className="ml-auto">
        Sign in
      </Button>
      <Button variant="ghost" size="xs">
        Retry
      </Button>
    </div>
  )
}

function TraceIcon({ outcome }: { outcome: Trace['outcome'] }): React.JSX.Element {
  if (outcome === 'refused') {
    return <Ban className="size-3.5 shrink-0 text-chat-foreground-faint" />
  }
  return (
    <ArrowRightLeft
      className={cn(
        'size-3.5 shrink-0',
        outcome === 'failed' ? 'text-destructive/70' : 'text-chat-foreground-faint'
      )}
    />
  )
}

function TraceRow({ trace }: { trace: Trace }): React.JSX.Element {
  const verb = trace.outcome === 'refused' ? 'Refused' : 'View called'
  return (
    <div className="flex min-h-6 items-center gap-2 text-sm">
      <TraceIcon outcome={trace.outcome} />
      <span className="shrink-0 text-chat-foreground-faint">{verb}</span>
      <span className="min-w-0 truncate text-chat-foreground">{trace.tool}</span>
      <span
        className={cn(
          'ml-auto shrink-0 pl-2 text-xs',
          trace.outcome === 'failed' ? 'text-destructive/80' : 'text-chat-foreground-faint'
        )}
      >
        {trace.detail}
      </span>
    </div>
  )
}

/* ---------- Variant A: a framed card under the tool line, with its own header ---------- */
function VariantA({ state }: { state: ViewState }): React.JSX.Element {
  return (
    <div>
      <NativeChatToolLine block={CALL} result={RESULT} />
      <div className="ml-6 mt-1">
        {state === 'error' ? (
          <ViewUnavailable className="rounded-md border border-border px-2 py-1.5" />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="flex h-7 items-center gap-1.5 border-b border-border bg-muted/40 px-2 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">acme-charts · Sales chart</span>
              <span className="ml-auto flex items-center gap-0.5">
                <Button variant="ghost" size="icon-xs" aria-label="Picture in picture">
                  <PictureInPicture2 />
                </Button>
                <Button variant="ghost" size="icon-xs" aria-label="Fullscreen">
                  <Maximize2 />
                </Button>
                <Button variant="ghost" size="icon-xs" aria-label="Hide view">
                  <X />
                </Button>
              </span>
            </div>
            {state === 'loading' ? (
              <Skeleton height={160} />
            ) : (
              // Grows with the page up to 480 px, then scrolls inside.
              <div className="max-h-[480px] overflow-auto scrollbar-sleek">
                <FakeServerPage tall={state === 'trace'} />
              </div>
            )}
            {state === 'trace' ? (
              <div className="border-t border-border px-2 py-1">
                {TRACES.map((t) => (
                  <TraceRow key={t.tool} trace={t} />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------- Variant B: borderless, full column width, like ::orca-visual ---------- */
function VariantB({ state }: { state: ViewState }): React.JSX.Element {
  return (
    <div>
      <NativeChatToolLine block={CALL} result={RESULT} />
      {state === 'error' ? (
        <ViewUnavailable className="ml-6 mt-1" />
      ) : (
        <div className="group/visual my-2">
          <div className="flex items-center justify-end gap-1 pb-1">
            <Button variant="outline" size="icon-xs" aria-label="Picture in picture">
              <PictureInPicture2 />
            </Button>
            <Button variant="outline" size="icon-xs" aria-label="Fullscreen">
              <Maximize2 />
            </Button>
          </div>
          {state === 'loading' ? (
            <Skeleton height={160} />
          ) : (
            // No frame of Orca's: the page owns every pixel; a border only when it asks (prefersBorder).
            <div className="overflow-hidden rounded-md">
              <FakeServerPage tall={state === 'trace'} />
            </div>
          )}
        </div>
      )}
      {state === 'trace'
        ? TRACES.map((t) => (
            <div key={t.tool} className="ml-0">
              <TraceRow trace={t} />
            </div>
          ))
        : null}
    </div>
  )
}

/* ---------- Variant C: a short preview inline, the view itself in a side panel ---------- */
function VariantC({ state }: { state: ViewState }): React.JSX.Element {
  const [open, setOpen] = useState(state === 'trace')
  return (
    <div className="flex gap-3">
      <div className="min-w-0 flex-1">
        <NativeChatToolLine block={CALL} result={RESULT} />
        {state === 'error' ? (
          <ViewUnavailable className="ml-6 mt-1" />
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative ml-6 mt-1 block w-[calc(100%-1.5rem)] cursor-pointer overflow-hidden rounded-md border border-border text-left"
          >
            {state === 'loading' ? (
              <Skeleton height={96} />
            ) : (
              <>
                <div className="pointer-events-none h-24 overflow-hidden">
                  <FakeServerPage />
                </div>
                <div className="absolute inset-x-0 bottom-0 flex h-10 items-end justify-center bg-gradient-to-t from-background to-transparent pb-1.5">
                  <span className="rounded-full border border-border bg-background px-3 py-0.5 text-xs text-foreground">
                    Open view
                  </span>
                </div>
              </>
            )}
          </button>
        )}
        {state === 'trace' ? (
          <p className="ml-6 mt-1 text-xs text-chat-foreground-faint">
            3 calls from the view · 1 failed · 1 refused
          </p>
        ) : null}
      </div>
      {open && state !== 'error' ? (
        <aside className="w-[300px] shrink-0 overflow-hidden rounded-lg border border-border">
          <div className="flex h-8 items-center gap-1.5 border-b border-border px-2 text-xs text-muted-foreground">
            <span className="min-w-0 truncate">acme-charts · Sales chart</span>
            <Button
              variant="ghost"
              size="icon-xs"
              className="ml-auto"
              aria-label="Close view"
              onClick={() => setOpen(false)}
            >
              <X />
            </Button>
          </div>
          <div className="max-h-[420px] overflow-auto scrollbar-sleek">
            <FakeServerPage tall />
          </div>
          {state === 'trace' ? (
            <div className="border-t border-border px-2 py-1">
              {TRACES.map((t) => (
                <TraceRow key={t.tool} trace={t} />
              ))}
            </div>
          ) : null}
        </aside>
      ) : null}
    </div>
  )
}

const VARIANTS = {
  A: { name: 'Framed card', View: VariantA },
  B: { name: 'Borderless, full width', View: VariantB },
  C: { name: 'Preview + side panel', View: VariantC }
} as const
type VariantKey = keyof typeof VARIANTS

function Transcript({
  variant,
  state
}: {
  variant: VariantKey
  state: ViewState
}): React.JSX.Element {
  const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  const { View } = VARIANTS[variant]
  return (
    <div
      className={`${NATIVE_CHAT_APPEARANCE_ROOT_CLASS} space-y-3 bg-background p-4 text-sm text-chat-foreground`}
      style={nativeChatAppearanceStyle({ theme })}
    >
      <div className="ml-auto w-fit max-w-[80%] rounded-2xl bg-muted px-3 py-2">
        Show me EMEA sales for Q3.
      </div>
      <p>I will open the sales chart for EMEA.</p>
      <View state={state} />
      <p>EMEA closed Q3 at 1.28 M€, with Germany in the lead.</p>
    </div>
  )
}

function readVariant(): VariantKey {
  const v = new URLSearchParams(window.location.search).get('variant')
  return v === 'B' || v === 'C' ? v : 'A'
}

/** Floating bar, deliberately not Orca styling: ←/→ or the arrows cycle variants, the state row picks a state. */
function Switcher(): React.JSX.Element {
  const [variant, setVariant] = useState<VariantKey>(readVariant)
  const [state, setState] = useState<ViewState>('ready')
  const keys = Object.keys(VARIANTS) as VariantKey[]
  const step = (d: number): void => {
    const next = keys[(keys.indexOf(variant) + d + keys.length) % keys.length]
    const url = new URL(window.location.href)
    url.searchParams.set('variant', next)
    window.history.replaceState(null, '', url)
    setVariant(next)
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowLeft') {
        step(-1)
      }
      if (e.key === 'ArrowRight') {
        step(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div className="pb-20">
      <Transcript key={`${variant}-${state}`} variant={variant} state={state} />
      <div className="fixed bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black px-3 py-1.5 text-xs text-white shadow-lg">
        <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
          <ChevronLeft className="size-4" />
        </button>
        <span>
          {variant} ({VARIANTS[variant].name})
        </span>
        <button type="button" onClick={() => step(1)} aria-label="Next variant">
          <ChevronRight className="size-4" />
        </button>
        <span className="mx-1 opacity-40">|</span>
        {(['loading', 'ready', 'error', 'trace'] as ViewState[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setState(s)}
            className={s === state ? 'underline' : 'opacity-60'}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}

const shot = (variant: VariantKey, state: ViewState) =>
  defineFixture({
    width: variant === 'C' ? 760 : 620,
    render: () => <Transcript variant={variant} state={state} />
  })

export const switcher = defineFixture({ width: 760, render: () => <Switcher /> })
export const A_ready = shot('A', 'ready')
export const A_loading = shot('A', 'loading')
export const A_error = shot('A', 'error')
export const A_trace = shot('A', 'trace')
export const B_ready = shot('B', 'ready')
export const B_loading = shot('B', 'loading')
export const B_error = shot('B', 'error')
export const B_trace = shot('B', 'trace')
export const C_ready = shot('C', 'ready')
export const C_loading = shot('C', 'loading')
export const C_error = shot('C', 'error')
export const C_trace = shot('C', 'trace')
