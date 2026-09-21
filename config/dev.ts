import type {UserConfigExport} from '@tarojs/cli'

/**
 * 本地开发构建配置（不混淆压缩）
 */
export default {
  mini: {
    debugReact: true
  },
  h5: {
    devServer: {
      port: Number(process.env.TARO_APP_DEV_PORT ?? 10086)
    }
  }
} satisfies UserConfigExport<'vite'>
