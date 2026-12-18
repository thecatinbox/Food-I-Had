const { getLocalUser, saveLocalUser, ensureUser } = require('../../utils/user')
const { listMyRecords } = require('../../utils/restaurant')

Page({
  data: {
    nickName: '',
    shareCode: '',
    eatenCount: 0,
    wantCount: 0,
    cloudReady: false
  },

  onShow() {
    this.refresh()
  },

  async refresh() {
    const app = getApp()
    let user = getLocalUser()
    try {
      user = await ensureUser()
    } catch (e) {}

    const records = await listMyRecords()
    this.setData({
      nickName: user.nickName || '吃货',
      shareCode: user.shareCode,
      eatenCount: records.filter((r) => r.status === 'eaten').length,
      wantCount: records.filter((r) => r.status === 'want').length,
      cloudReady: !!app.globalData.cloudReady
    })
  },

  onNickInput(e) {
    this.setData({ nickName: e.detail.value })
  },

  onSaveNick() {
    const user = getLocalUser()
    user.nickName = (this.data.nickName || '吃货').trim()
    saveLocalUser(user)
    const app = getApp()
    app.globalData.userInfo = user

    if (app.globalData.cloudReady) {
      wx.cloud.callFunction({
        name: 'login',
        data: { action: 'updateProfile', nickName: user.nickName }
      }).catch(() => {})
    }
    wx.showToast({ title: '已保存' })
  },

  onCopyCode() {
    wx.setClipboardData({
      data: this.data.shareCode,
      success: () => wx.showToast({ title: '记录码已复制' })
    })
  },

  onGoShare() {
    wx.navigateTo({ url: '/pages/share/share' })
  },

  onShareAppMessage() {
    return {
      title: `来看看我吃过的馆子，记录码 ${this.data.shareCode}`,
      path: `/pages/share/share?code=${this.data.shareCode}`
    }
  }
})
