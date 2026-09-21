// @ts-nocheck

import {createClient} from '@supabase/supabase-js'
import Taro, {showToast} from '@tarojs/taro'
import {getSupabaseConfig} from './supabaseConfig'

const supabaseConfig = getSupabaseConfig()
if (!supabaseConfig) {
  throw new Error(
    '[童年翻译器] 缺少 Supabase 配置：请复制 .env.example 为 .env，并填写 TARO_APP_SUPABASE_URL 与 TARO_APP_SUPABASE_ANON_KEY（详见 README「快速开始」）'
  )
}

let noticed = false
export const customFetch: typeof fetch = async (url: string, options: RequestInit) => {
  let headers: HeadersInit = options.headers || {}
  const {method = 'GET', body} = options

  if (options.headers instanceof Map) {
    headers = Object.fromEntries(options.headers)
  }

  const res = await Taro.request({
    url,
    method: method as keyof Taro.request.Method,
    header: headers,
    data: body,
    responseType: 'text'
  })

  // 全局启停提示
  if (res.statusCode > 300 && res.data?.code === 'SupabaseNotReady' && !noticed) {
    const tip = res.data.message || res.data.msg || '服务端报错'
    noticed = true
    showToast({
      title: tip,
      icon: 'error',
      duration: 5000
    })
  }

  return {
    ok: res.statusCode >= 200 && res.statusCode < 300,
    status: res.statusCode,
    json: async () => res.data,
    text: async () => JSON.stringify(res.data),
    data: res.data, // 兼容小程序的返回格式
    headers: {
      get: (key: string) => res.header?.[key] || res.header?.[key?.toLowerCase()]
    }
  } as unknown as Response
}

export const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey, {
  global: {
    fetch: customFetch
  },
  auth: {
    storageKey: `${supabaseConfig.appId}-auth-token`
  }
})
