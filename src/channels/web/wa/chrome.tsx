import type { FormEvent, ReactNode, RefObject } from 'react'
import { Logo } from '../../../ui'

const ICON = { viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const

export function StatusBar({ time }: { time: string }) {
  return (
    <div className="wa__sysbar" aria-hidden="true">
      <span>{time}</span>
      <span className="wa__sys">
        <svg viewBox="0 0 20 12">
          <rect x="0" y="8" width="3" height="4" rx="0.6" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="0.6" />
          <rect x="10" y="3" width="3" height="9" rx="0.6" />
          <rect x="15" y="0" width="3" height="12" rx="0.6" />
        </svg>
        <svg viewBox="0 0 18 12">
          <path d="M9 2.2c2.5 0 4.8.9 6.5 2.5l1.3-1.4A11.6 11.6 0 0 0 9 .3 11.6 11.6 0 0 0 1.2 3.3l1.3 1.4A9.7 9.7 0 0 1 9 2.2zm0 3.6c1.5 0 2.9.6 4 1.5l1.3-1.4A7.7 7.7 0 0 0 9 4a7.7 7.7 0 0 0-5.3 1.9L5 7.3a5.8 5.8 0 0 1 4-1.5zm0 3.5c.7 0 1.3.3 1.8.7L9 12 7.2 10c.5-.4 1.1-.7 1.8-.7z" />
        </svg>
        <svg viewBox="0 0 26 12">
          <rect
            x="0.6"
            y="0.6"
            width="21"
            height="10.8"
            rx="2.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <rect x="2.2" y="2.2" width="14" height="7.6" rx="1.2" />
          <rect x="23" y="3.8" width="2.2" height="4.4" rx="1" />
        </svg>
      </span>
    </div>
  )
}

/** The green tick a business chat shows beside its name. */
export function VerifiedBadge({ label }: { label: string }) {
  return (
    <svg className="wa__verified" viewBox="0 0 24 24" role="img" aria-label={label}>
      <circle cx="12" cy="12" r="11" fill="#25d366" />
      <path
        d="M7 12.4l3.2 3.2L17 8.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

interface HeaderProps {
  name: string
  status: string
  verifiedLabel: string
  langLabel: string
  langName: string
  langCode: string
  onLang: () => void
}

export function ChatHeader({
  name,
  status,
  verifiedLabel,
  langLabel,
  langName,
  langCode,
  onLang,
}: HeaderProps) {
  return (
    <header className="wa__head">
      <span className="wa__back" aria-hidden="true">
        <svg {...ICON}>
          <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" />
        </svg>
      </span>
      <span className="wa__avatar" aria-hidden="true">
        <Logo size={30} />
      </span>
      <div className="wa__who">
        <span className="wa__name">
          <strong>{name}</strong>
          <VerifiedBadge label={verifiedLabel} />
        </span>
        <span className="wa__status" aria-live="off">
          {status}
        </span>
      </div>
      <span className="wa__icons">
        <button type="button" className="wa__lang" onClick={onLang} aria-label={langLabel}>
          <span lang={langCode}>{langName}</span>
        </button>
        <svg {...ICON}>
          <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11z" />
        </svg>
        <svg {...ICON}>
          <circle cx="12" cy="5" r="1.9" />
          <circle cx="12" cy="12" r="1.9" />
          <circle cx="12" cy="19" r="1.9" />
        </svg>
      </span>
    </header>
  )
}

/** A yellow notice chip and a date chip, as at the top of a real chat. */
export function ChatIntro({ today, notice }: { today: string; notice: string }) {
  return (
    <>
      <div className="wa__day">
        <span>{today}</span>
      </div>
      <p className="wa__notice">{notice}</p>
    </>
  )
}

interface ComposerProps {
  draft: string
  onDraft: (v: string) => void
  onSubmit: (e: FormEvent) => void
  busy: boolean
  placeholder: string
  sendLabel: string
  lang: string
  inputRef: RefObject<HTMLInputElement | null>
  /** Extra controls (e.g. nothing) rendered inside the field, before the icons */
  children?: ReactNode
}

export function Composer({
  draft,
  onDraft,
  onSubmit,
  busy,
  placeholder,
  sendLabel,
  lang,
  inputRef,
}: ComposerProps) {
  const typing = draft.trim() !== ''
  return (
    <>
      <form className="wa__composer" onSubmit={onSubmit}>
        <div className="wa__field">
          <svg {...ICON}>
            <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-3.5-9a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5zm7 0a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5zM12 17.5c2.3 0 4.2-1.4 5-3.5H7c.8 2.1 2.7 3.5 5 3.5z" />
          </svg>
          <input
            ref={inputRef}
            className="wa__input"
            type="text"
            lang={lang}
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            autoComplete="off"
          />
          <svg {...ICON}>
            <path d="M16.5 6.5v9a4.5 4.5 0 0 1-9 0V6a3 3 0 0 1 6 0v8.5a1.5 1.5 0 0 1-3 0V7H9.5v7.5a3 3 0 0 0 6 0V6a4.5 4.5 0 0 0-9 0v9.5a6 6 0 0 0 12 0v-9z" />
          </svg>
          {!typing && (
            <svg {...ICON}>
              <path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
            </svg>
          )}
        </div>
        <button type="submit" className="wa__send" aria-label={sendLabel} disabled={busy}>
          {typing ? (
            <svg {...ICON}>
              <path d="M3 20.5 21 12 3 3.5v6.6l11 1.9-11 1.9z" fill="currentColor" />
            </svg>
          ) : (
            <svg {...ICON}>
              <path
                d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z"
                fill="currentColor"
              />
            </svg>
          )}
        </button>
      </form>
      <div className="wa__home" aria-hidden="true" />
    </>
  )
}

export function ReplyIcon() {
  return (
    <svg {...ICON}>
      <path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" />
    </svg>
  )
}
