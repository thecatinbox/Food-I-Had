const { ensureUser, getLocalUser } = require('./utils/user')
const { RESTAURANT_TYPES } = require('./utils/constants')

App({
  globalData: {
    userInfo: null,
    openid: '',
    shareCode: '',
    cloudReady: false,
    restaurantTypes: RESTAURANT_TYPES
  },

  onLaunch() {
    if (wx.cloud) {
      try {
        wx.cloud.init({
          // 请在微信开发者工具中开通云开发后，填入环境 ID
          // env: 'your-env-id',
          traceUser: true
        })
        this.globalData.cloudReady = true
      } catch (e) {
        console.warn('云开发初始化失败，将使用本地存储', e)
        this.globalData.cloudReady = false
      }
    } else {
      console.warn('基础库过低，无云能力，使用本地存储')
    }

    ensureUser().then((user) => {
      this.globalData.userInfo = user
      this.globalData.openid = user.openid || ''
      this.globalData.shareCode = user.shareCode || ''
    }).catch(() => {
      const local = getLocalUser()
      this.globalData.userInfo = local
      this.globalData.shareCode = local.shareCode
    })
  }
})
