import type { StreamEvent } from '@convui/protocol'

export type CompositionMode = 'embedded' | 'floating' | 'fullscreen' | 'split' | 'inline'

export type ViewportPreset = 'desktop' | 'tablet' | 'mobile'

export type InspectorTab = 'scenarios' | 'theme' | 'json' | 'events'

export type ResponseSpeed = 'fast' | 'normal' | 'slow'

export const COMPOSITION_OPTIONS: { id: CompositionMode; label: string }[] = [
  { id: 'embedded', label: 'Embedded' },
  { id: 'floating', label: 'Floating' },
  { id: 'fullscreen', label: 'Fullscreen' },
  { id: 'split', label: 'Split' },
  { id: 'inline', label: 'Inline' },
]

export const VIEWPORT_OPTIONS: { id: ViewportPreset; label: string; width: number }[] = [
  { id: 'desktop', label: 'Desktop', width: 1060 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'mobile', label: 'Mobile', width: 390 },
]

export const INSPECTOR_TABS: { id: InspectorTab; label: string }[] = [
  { id: 'scenarios', label: 'Scenarios' },
  { id: 'theme', label: 'Theme' },
  { id: 'json', label: 'JSON' },
  { id: 'events', label: 'Events' },
]

export const RESPONSE_SPEED_OPTIONS: {
  id: ResponseSpeed
  label: string
  delayMs: number
}[] = [
  { id: 'fast', label: 'Fast · 24 ms', delayMs: 24 },
  { id: 'normal', label: 'Normal · 80 ms', delayMs: 80 },
  { id: 'slow', label: 'Slow · 220 ms', delayMs: 220 },
]

/** Approximate centered message rail from Figma Desktop composition. */
export const MESSAGE_RAIL_MAX_PX = 680

/** Inspector width from Figma Desktop composition. */
export const INSPECTOR_WIDTH_PX = 332

export type SessionEventKind = 'stream' | 'action' | 'interaction' | 'session'

export type SessionEvent = {
  id: string
  at: number
  kind: SessionEventKind
  label: string
  detail?: string
  /** Present when the entry mirrors a protocol stream event. */
  streamType?: StreamEvent['type']
}

export type EventFilter = 'all' | 'stream' | 'actions'
