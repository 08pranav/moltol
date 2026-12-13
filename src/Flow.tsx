import { t, type Lang, type MessageKey } from './i18n'
import './Flow.css'

const STEPS = [1, 2, 3, 4, 5, 6] as const

interface Props {
  lang: Lang
  /** The step happening now, 1 to 6. 0 means nothing has started. */
  active: number
  /** Steps after this one are not in the prototype yet and are marked as the pilot */
  builtUpTo: number
}

/** The deck's six steps, from the photo to the UPI payment, lit up as the live lot moves along. */
export function Flow({ lang, active, builtUpTo }: Props) {
  return (
    <section className="flow" aria-label={t(lang, 'flow.title')}>
      <h2 className="flow__title">{t(lang, 'flow.title')}</h2>
      <ol className="flow__steps">
        {STEPS.map((n) => {
          const done = n < active
          const now = n === active
          const pilot = n > builtUpTo
          return (
            <li
              key={n}
              className={`flow__step${done ? ' is-done' : ''}${now ? ' is-now' : ''}${pilot ? ' is-pilot' : ''}`}
              aria-current={now ? 'step' : undefined}
            >
              <span className="flow__num" aria-hidden="true">
                {done ? '✓' : n}
              </span>
              <span className="flow__text">
                <strong>{t(lang, `flow.s${n}` as MessageKey)}</strong>
                <span>{t(lang, `flow.d${n}` as MessageKey)}</span>
                {pilot && <em>{t(lang, 'flow.pilot')}</em>}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
