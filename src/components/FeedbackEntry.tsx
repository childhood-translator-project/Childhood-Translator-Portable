import Taro, {getEnv} from '@tarojs/taro'
import type {Locale} from '@/client/analysisApi'
import {getUiCopy} from '@/i18n'

interface FeedbackEntryProps {
  locale: Locale
}

function feedbackUrl(locale: Locale): string | null {
  const localized = locale === 'en-US'
    ? process.env.TARO_APP_FEEDBACK_URL_EN?.trim()
    : process.env.TARO_APP_FEEDBACK_URL_ZH?.trim()
  const configured = localized || process.env.TARO_APP_FEEDBACK_URL?.trim()
  return configured || null
}

export default function FeedbackEntry({locale}: FeedbackEntryProps) {
  const url = feedbackUrl(locale)
  const copy = getUiCopy(locale).feedback

  if (!url) {
    return null
  }

  const handleOpen = async () => {
    if (getEnv() === 'WEB') {
      window.open(url, '_blank', 'noopener,noreferrer')
      return
    }

    await Taro.setClipboardData({data: url})
    Taro.showToast({title: copy.copied, icon: 'none'})
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      className="w-full bg-secondary/10 rounded-2xl p-5 flex items-center justify-between text-left"
    >
      <div className="flex items-center gap-3">
        <div className="i-mdi-message-draw text-2xl text-secondary flex-shrink-0" />
        <div>
          <p className="text-lg font-bold text-foreground">{copy.title}</p>
          <p className="text-sm text-muted-foreground mt-1">{copy.description}</p>
        </div>
      </div>
      <div className="i-mdi-open-in-new text-xl text-secondary" />
    </button>
  )
}
