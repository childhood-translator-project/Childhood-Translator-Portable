const pages = ['pages/home/index', 'pages/result/index']

//  To fully leverage TypeScript's type safety and ensure its correctness, always enclose the configuration object within the global defineAppConfig helper function.
export default defineAppConfig({
  pages,
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#E8D5F2',
    navigationBarTitleText: '童年翻译器',
    navigationBarTextStyle: 'black'
  },
  // 录音权限配置
  permission: {
    'scope.record': {
      desc: '需要使用您的麦克风进行语音输入'
    }
  }
})
