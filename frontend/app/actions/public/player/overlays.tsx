import { css, on, ref } from 'remix/component'

import { bindingKeys, BINDINGS, type ShortcutGroup } from './keys.ts'
import { accent, eyebrowStyle, hairline, iconButtonStyle } from './styles.ts'
import type { Track } from './types.ts'

export interface OsdMessage {
  seq: number
  text: string
}

/** A short pill in the middle of the stage that confirms an action, such as "Volume 70%". The seq key restarts its fade. */
export function Osd(message: OsdMessage | null) {
  return (
    <div mix={osdLayerStyle} role="status" aria-live="polite">
      {message ? [<p key={message.seq} mix={osdStyle}>{message.text}</p>] : null}
    </div>
  )
}

export interface TitleCardMessage {
  seq: number
  track: Track
}

/** A large title for a few seconds whenever a new track starts. */
export function TitleCard(message: TitleCardMessage | null) {
  return (
    <div mix={titleLayerStyle} aria-hidden="true">
      {message
        ? [
            <div key={message.seq} mix={titleCardStyle}>
              <p mix={eyebrowStyle}>Now playing</p>
              <p mix={titleTextStyle}>{message.track.title}</p>
              {message.track.artist ? <p mix={artistTextStyle}>{message.track.artist}</p> : null}
            </div>,
          ]
        : null}
    </div>
  )
}

const GROUPS: ShortcutGroup[] = ['Playback', 'Volume', 'Library', 'Visualizer', 'View']

export interface HelpDialogProps {
  bind: (node: HTMLDialogElement) => void
  close: () => void
}

/** The keyboard shortcut reference. It is a native dialog, so focus is trapped and Esc closes it. */
export function HelpDialog(props: HelpDialogProps) {
  return (
    <dialog mix={[dialogStyle, ref((node) => props.bind(node))]} aria-labelledby="shortcuts-title">
      <div mix={dialogHeadStyle}>
        <h2 id="shortcuts-title" mix={dialogTitleStyle}>
          Keyboard shortcuts
        </h2>
        <button
          type="button"
          aria-label="Close"
          mix={[
            iconButtonStyle,
            on('click', () => {
              props.close()
            }),
          ]}
        >
          ✕
        </button>
      </div>

      <div mix={groupsStyle}>
        {GROUPS.map((group) => (
          <section key={group} mix={groupStyle}>
            <h3 mix={eyebrowStyle}>{group}</h3>
            <dl mix={listStyle}>
              {BINDINGS.filter((binding) => binding.group === group).map((binding) => (
                <div key={`${bindingKeys(binding)}-${binding.action}`} mix={rowStyle}>
                  <dt>
                    <kbd mix={kbdStyle}>{bindingKeys(binding)}</kbd>
                  </dt>
                  <dd mix={descriptionStyle}>{binding.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  )
}

const osdLayerStyle = css({
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  pointerEvents: 'none',
})

const osdStyle = css({
  margin: 0,
  padding: '10px 18px',
  borderRadius: '999px',
  background: 'rgba(7, 8, 13, 0.72)',
  border: `1px solid color-mix(in oklch, ${accent} 50%, transparent)`,
  color: '#f4f6fb',
  fontSize: '14px',
  fontWeight: 700,
  animation: 'osd-fade 1000ms ease forwards',
  '@keyframes osd-fade': {
    '0%': { opacity: 0, transform: 'translateY(6px) scale(0.98)' },
    '12%': { opacity: 1, transform: 'none' },
    '72%': { opacity: 1 },
    '100%': { opacity: 0 },
  },
  '@keyframes osd-hold': {
    '0%': { opacity: 1 },
    '70%': { opacity: 1 },
    '100%': { opacity: 0 },
  },
  '@media (prefers-reduced-motion: reduce)': { animation: 'osd-hold 1000ms linear forwards' },
})

const titleLayerStyle = css({ position: 'absolute', inset: 0, pointerEvents: 'none' })

const titleCardStyle = css({
  position: 'absolute',
  left: '28px',
  bottom: '28px',
  display: 'grid',
  gap: '4px',
  maxWidth: 'min(70%, 720px)',
  animation: 'title-card 4200ms ease forwards',
  '@keyframes title-card': {
    '0%': { opacity: 0, transform: 'translateY(10px)' },
    '10%': { opacity: 1, transform: 'none' },
    '78%': { opacity: 1, transform: 'none' },
    '100%': { opacity: 0, transform: 'translateY(-6px)' },
  },
  '@keyframes title-hold': {
    '0%': { opacity: 1 },
    '78%': { opacity: 1 },
    '100%': { opacity: 0 },
  },
  '@media (prefers-reduced-motion: reduce)': { animation: 'title-hold 4200ms linear forwards' },
})

const titleTextStyle = css({
  margin: 0,
  fontSize: 'clamp(18px, 2.6vw, 32px)',
  fontWeight: 700,
  textShadow: '0 4px 24px rgba(0, 0, 0, 0.6)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
})

const artistTextStyle = css({ margin: 0, fontSize: '13px', opacity: 0.75 })

export const dialogStyle = css({
  width: 'min(760px, 92vw)',
  maxHeight: '86vh',
  overflowY: 'auto',
  padding: '22px 24px',
  boxSizing: 'border-box',
  borderRadius: '22px',
  border: `1px solid ${hairline}`,
  background: 'rgba(14, 16, 24, 0.96)',
  color: '#e8ebf2',
  font: 'inherit',
  boxShadow: '0 40px 120px -40px rgba(0, 0, 0, 0.9)',
  '&::backdrop': { background: 'rgba(3, 4, 8, 0.65)', backdropFilter: 'blur(4px)' },
  '&[open]': { animation: 'dialog-in 240ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
  '@keyframes dialog-in': {
    from: { opacity: 0, transform: 'translateY(10px) scale(0.98)' },
    to: { opacity: 1, transform: 'none' },
  },
  '@media (prefers-reduced-motion: reduce)': { '&[open]': { animation: 'none' } },
})

export const dialogHeadStyle = css({ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' })

export const dialogTitleStyle = css({ margin: 0, fontSize: '18px' })

const groupsStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '18px 28px',
  '@media (max-width: 640px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
})

const groupStyle = css({ display: 'grid', gap: '8px', alignContent: 'start' })

const listStyle = css({ display: 'grid', gap: '6px', margin: 0 })

const rowStyle = css({ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr)', alignItems: 'center', gap: '10px' })

const kbdStyle = css({
  display: 'inline-block',
  minWidth: '28px',
  padding: '3px 8px',
  borderRadius: '7px',
  border: `1px solid ${hairline}`,
  background: 'rgba(255, 255, 255, 0.05)',
  fontFamily: 'inherit',
  fontSize: '12px',
  textAlign: 'center',
})

const descriptionStyle = css({ margin: 0, fontSize: '13px', opacity: 0.85 })
