import { css, on, ref } from 'remix/component'

import { VISUALIZERS } from '../visualizer/effects.ts'
import { TrackArt } from './art.tsx'
import { formatTime } from './format.ts'
import { accent, eyebrowStyle, hairline, STAGE_HEIGHT, toggleStyle } from './styles.ts'
import { AUTO_SWITCH_BEATS, type Track } from './types.ts'

export type SidebarTab = 'library' | 'queue'

export interface SidebarProps {
  tracks: Track[]
  /** Library indices shown in the Library tab, after the search filter. */
  visible: number[]
  /** Library indices of the tracks that play next. */
  upcoming: number[]
  tab: SidebarTab
  query: string
  current: number
  playing: boolean
  effectIndex: number
  autoSwitch: boolean
  open: boolean
  coverUrl: (track: Track) => string | null
  onPlay: (index: number) => void
  onTab: (tab: SidebarTab) => void
  onQuery: (query: string) => void
  bindSearch: (node: HTMLInputElement) => void
  onChooseEffect: (index: number) => void
  onToggleAutoSwitch: (enabled: boolean) => void
}

export function Sidebar(props: SidebarProps) {
  const { tracks, current, playing, effectIndex, autoSwitch, open, tab } = props
  const listed = tab === 'library' ? props.visible : props.upcoming

  return (
    <aside mix={sidebarStyle} data-open={open ? 'true' : 'false'}>
      <div mix={tabsStyle} role="tablist" aria-label="Playlist">
        {(['library', 'queue'] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name ? 'true' : 'false'}
            mix={[
              tabStyle,
              on('click', () => {
                props.onTab(name)
              }),
            ]}
          >
            {name === 'library' ? `Library ${tracks.length}` : `Up next ${props.upcoming.length}`}
          </button>
        ))}
      </div>

      {tab === 'library' ? (
        <input
          type="search"
          aria-label="Search library"
          placeholder="Search title or artist"
          value={props.query}
          mix={[
            searchStyle,
            ref((node) => props.bindSearch(node)),
            on('input', (event) => {
              props.onQuery(event.currentTarget.value)
            }),
          ]}
        />
      ) : null}

      {listed.length === 0 ? (
        <p mix={emptyStyle}>{tab === 'library' ? 'No tracks match.' : 'Nothing queued.'}</p>
      ) : null}

      <ol mix={listStyle}>
        {listed.map((index) => {
          const item = tracks[index]
          const isCurrent = index === current

          return (
            <li key={item.id}>
              <button
                type="button"
                aria-current={isCurrent ? 'true' : undefined}
                mix={[
                  rowStyle,
                  on('click', () => {
                    props.onPlay(index)
                  }),
                ]}
              >
                <span mix={artSlotStyle}>
                  {TrackArt({ track: item, src: props.coverUrl(item), size: 36 })}
                  {isCurrent && playing ? NowBars() : null}
                </span>
                <span mix={rowTextStyle}>
                  <span mix={ellipsisStyle}>{item.title}</span>
                  <span mix={[ellipsisStyle, mutedStyle]}>{item.artist ?? 'Unknown artist'}</span>
                </span>
                <span mix={durationStyle}>{formatTime(item.duration)}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div mix={sectionHeadStyle}>
        <h2 mix={eyebrowStyle}>Visualizer</h2>
      </div>
      <div mix={effectGridStyle}>
        {VISUALIZERS.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={index === effectIndex ? 'true' : 'false'}
            mix={[
              effectButtonStyle,
              on('click', () => {
                props.onChooseEffect(index)
              }),
            ]}
          >
            {item.name}
          </button>
        ))}
      </div>

      <label mix={toggleStyle}>
        <input
          type="checkbox"
          checked={autoSwitch}
          mix={on('change', (event) => {
            props.onToggleAutoSwitch(event.currentTarget.checked)
          })}
        />
        Auto switch every {AUTO_SWITCH_BEATS} beats
      </label>
    </aside>
  )
}

function NowBars() {
  return (
    <span mix={nowBarsStyle} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

const tabsStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '4px',
  padding: '3px',
  borderRadius: '12px',
  background: 'rgba(255, 255, 255, 0.04)',
})

const tabStyle = css({
  padding: '6px 8px',
  borderRadius: '9px',
  border: 'none',
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  fontSize: '11px',
  letterSpacing: '0.04em',
  opacity: 0.6,
  cursor: 'pointer',
  '&:hover': { opacity: 0.9 },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '1px' },
  '&[aria-selected="true"]': {
    opacity: 1,
    background: `color-mix(in oklch, ${accent} 16%, transparent)`,
    color: accent,
  },
})

const searchStyle = css({
  width: '100%',
  boxSizing: 'border-box',
  padding: '8px 10px',
  borderRadius: '10px',
  border: `1px solid ${hairline}`,
  background: 'rgba(0, 0, 0, 0.3)',
  color: 'inherit',
  font: 'inherit',
  fontSize: '12px',
  '&::placeholder': { color: 'rgba(255, 255, 255, 0.35)' },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '1px' },
})

const emptyStyle = css({ margin: '8px 0', fontSize: '12px', opacity: 0.5 })

const sidebarStyle = css({
  display: 'grid',
  alignContent: 'start',
  gap: '12px',
  height: STAGE_HEIGHT,
  boxSizing: 'border-box',
  padding: '16px',
  borderRadius: '20px',
  background: 'rgba(14, 16, 24, 0.6)',
  border: `1px solid ${hairline}`,
  backdropFilter: 'blur(14px)',
  overflowY: 'auto',
  '[data-theater="true"] &': { display: 'none' },
  '@media (max-width: 900px)': {
    position: 'fixed',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    width: 'min(340px, 86vw)',
    height: 'auto',
    borderRadius: '0 20px 20px 0',
    transform: 'translateX(-105%)',
    transition: 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
    '&[data-open="true"]': { transform: 'none' },
  },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

const sectionHeadStyle = css({
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '8px',
  margin: '4px 0 0',
})

const countStyle = css({ fontSize: '11px', opacity: 0.45, fontVariantNumeric: 'tabular-nums' })

const listStyle = css({ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '2px' })

const rowStyle = css({
  width: '100%',
  display: 'grid',
  gridTemplateColumns: 'auto minmax(0, 1fr) auto',
  alignItems: 'center',
  gap: '10px',
  padding: '6px 8px',
  borderRadius: '12px',
  border: '1px solid transparent',
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background 150ms ease',
  '&:hover': { background: 'rgba(255, 255, 255, 0.05)' },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '1px' },
  '&[aria-current="true"]': {
    background: `color-mix(in oklch, ${accent} 14%, transparent)`,
    borderColor: `color-mix(in oklch, ${accent} 35%, transparent)`,
    color: accent,
  },
})

const artSlotStyle = css({ position: 'relative', display: 'block', width: '36px', height: '36px' })

const rowTextStyle = css({ display: 'grid', gap: '2px', minWidth: 0 })

const ellipsisStyle = css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })

const mutedStyle = css({ fontSize: '11px', opacity: 0.55 })

const durationStyle = css({ fontSize: '11px', opacity: 0.5, fontVariantNumeric: 'tabular-nums' })

const nowBarsStyle = css({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'center',
  gap: '3px',
  padding: '8px',
  boxSizing: 'border-box',
  background: 'rgba(7, 8, 13, 0.55)',
  borderRadius: '10px',
  '& > span': {
    width: '3px',
    height: '100%',
    borderRadius: '2px',
    background: accent,
    transformOrigin: 'bottom',
    animation: 'now-bars 900ms ease-in-out infinite alternate',
  },
  '& > span:nth-child(2)': { animationDelay: '-300ms' },
  '& > span:nth-child(3)': { animationDelay: '-600ms' },
  '@keyframes now-bars': {
    from: { transform: 'scaleY(0.25)' },
    to: { transform: 'scaleY(1)' },
  },
  '@media (prefers-reduced-motion: reduce)': {
    '& > span': { animation: 'none', transform: 'scaleY(0.6)' },
  },
})

const effectGridStyle = css({ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' })

const effectButtonStyle = css({
  padding: '8px 10px',
  borderRadius: '10px',
  border: `1px solid rgba(255, 255, 255, 0.08)`,
  background: 'rgba(255, 255, 255, 0.03)',
  color: 'inherit',
  font: 'inherit',
  fontSize: '12px',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background 150ms ease, border-color 150ms ease',
  '&:hover': { background: 'rgba(255, 255, 255, 0.07)' },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '2px' },
  '&[aria-pressed="true"]': {
    borderColor: accent,
    background: `color-mix(in oklch, ${accent} 16%, transparent)`,
    color: accent,
  },
})
