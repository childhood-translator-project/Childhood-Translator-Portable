export type Severity = 'mild' | 'moderate' | 'severe'
export type LegacySeverity = '轻微' | '中度' | '严重'

export function toCanonicalSeverity(value: string | undefined): Severity {
  if (value === 'mild' || value === '轻微') return 'mild'
  if (value === 'severe' || value === '严重') return 'severe'
  return 'moderate'
}

export function toLegacySeverity(value: string | undefined): LegacySeverity {
  const labels: Record<Severity, LegacySeverity> = {
    mild: '轻微',
    moderate: '中度',
    severe: '严重'
  }
  return labels[toCanonicalSeverity(value)]
}
