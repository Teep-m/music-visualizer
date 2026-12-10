import { css } from 'remix/component'

import { hairline } from './styles.ts'

export interface Toast {
  id: number
  text: string
}

export function Toasts(items: Toast[]) {
  return (
    <div mix={toastsStyle} role="status" aria-live="polite">
      {items.map((item) => (
        <p key={item.id} mix={toastStyle}>
          {item.text}
        </p>
      ))}
    </div>
  )
}

const toastsStyle = css({
  position: 'fixed',
  right: '24px',
  bottom: '132px',
  zIndex: 40,
  display: 'grid',
  gap: '8px',
  justifyItems: 'end',
  pointerEvents: 'none',
  '@media (max-width: 900px)': { right: '14px', left: '14px', bottom: '250px', justifyItems: 'stretch' },
})

const toastStyle = css({
  margin: 0,
  maxWidth: '360px',
  padding: '10px 14px',
  borderRadius: '12px',
  background: 'rgba(14, 16, 24, 0.9)',
  border: `1px solid ${hairline}`,
  boxShadow: '0 16px 40px -18px rgba(0, 0, 0, 0.8)',
  color: '#e8ebf2',
  fontSize: '12px',
  backdropFilter: 'blur(10px)',
  animation: 'toast-in 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
  '@keyframes toast-in': {
    from: { opacity: 0, transform: 'translateY(8px)' },
    to: { opacity: 1, transform: 'none' },
  },
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
})
