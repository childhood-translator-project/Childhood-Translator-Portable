import type {Locale} from '@/client/analysisApi'
import {getUiCopy} from '@/i18n'

interface CollaborationCreditProps {
  locale: Locale
  compact?: boolean
}

export default function CollaborationCredit({locale, compact = false}: CollaborationCreditProps) {
  const copy = getUiCopy(locale).collaboration

  return (
    <div className={`bg-card rounded-2xl shadow-soft ${compact ? 'p-4' : 'p-5'}`}>
      <p className="text-sm font-bold text-primary mb-3">{copy.label}</p>
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="i-mdi-account-group-outline text-2xl text-primary flex-shrink-0 mt-1" />
          <div>
            <p className="text-base font-bold text-foreground">{copy.ngoName}</p>
            {!compact && <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{copy.ngoDescription}</p>}
          </div>
        </div>
        <div className="flex items-start gap-3">
          <div className="i-mdi-lightbulb-on-outline text-2xl text-secondary flex-shrink-0 mt-1" />
          <div>
            <p className="text-base font-bold text-foreground">{copy.hackathonName}</p>
            <p className="text-sm text-muted-foreground mt-1">{copy.hackathonTheme}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
