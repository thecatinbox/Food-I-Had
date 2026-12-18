const STORAGE_KEYS = {
  USER: 'fih_user',
  RECORDS: 'fih_records',
  FAVORITES: 'fih_favorites'
}

function genId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function genShareCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

function getLocalUser() {
  let user = wx.getStorageSync(STORAGE_KEYS.USER)
  if (!user || !user.shareCode) {
    user = {
      openid: `local_${genId('u')}`,
      nickName: '吃货',
      avatarUrl: '',
      shareCode: genShareCode(),
      createdAt: Date.now()
    }
    wx.setStorageSync(STORAGE_KEYS.USER, user)
  }
  return user
}

function saveLocalUser(user) {
  wx.setStorageSync(STORAGE_KEYS.USER, user)
  return user
}

async function ensureUser() {
  const app = getApp()
  const local = getLocalUser()

  if (!app.globalData.cloudReady) {
    return local
  }

  try {
    const res = await wx.cloud.callFunction({ name: 'login' })
    const cloudUser = res.result && res.result.user
    if (cloudUser) {
      const merged = {
        ...local,
        ...cloudUser,
        shareCode: cloudUser.shareCode || local.shareCode
      }
      saveLocalUser(merged)
      return merged
    }
  } catch (e) {
    console.warn('login cloud failed, use local user', e)
  }
  return local
}

module.exports = {
  STORAGE_KEYS,
  genId,
  genShareCode,
  getLocalUser,
  saveLocalUser,
  ensureUser
}
