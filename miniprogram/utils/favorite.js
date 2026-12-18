const { STORAGE_KEYS, genId, getLocalUser } = require('./user')

function readLocalFavorites() {
  return wx.getStorageSync(STORAGE_KEYS.FAVORITES) || []
}

function writeLocalFavorites(list) {
  wx.setStorageSync(STORAGE_KEYS.FAVORITES, list)
}

async function listFavorites() {
  const app = getApp()
  const user = getLocalUser()
  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('favorites')
        .where({ userId: user.openid })
        .orderBy('createdAt', 'desc')
        .limit(200)
        .get()
      if (res.data) {
        writeLocalFavorites(res.data)
        return res.data
      }
    } catch (e) {
      console.warn('cloud favorites failed', e)
    }
  }
  return readLocalFavorites()
}

async function isFavorited(restaurantId) {
  const list = await listFavorites()
  return list.some((f) => f.restaurantId === restaurantId)
}

async function addFavorite(record, fromUser) {
  const user = getLocalUser()
  const app = getApp()
  const item = {
    _id: genId('fav'),
    userId: user.openid,
    restaurantId: record._id,
    name: record.name,
    type: record.type,
    score: record.score,
    address: record.address,
    latitude: record.latitude,
    longitude: record.longitude,
    photos: record.photos || [],
    fromShareCode: (fromUser && fromUser.shareCode) || record.ownerShareCode || '',
    fromNickName: (fromUser && fromUser.nickName) || '',
    createdAt: Date.now()
  }

  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const exist = await db.collection('favorites').where({
        userId: user.openid,
        restaurantId: record._id
      }).count()
      if (exist.total > 0) {
        wx.showToast({ title: '已收藏', icon: 'none' })
        return item
      }
      const res = await db.collection('favorites').add({
        data: { ...item, _id: undefined }
      })
      item._id = res._id
    } catch (e) {
      console.warn('cloud add favorite failed', e)
    }
  }

  const list = readLocalFavorites()
  if (!list.some((f) => f.restaurantId === record._id)) {
    list.unshift(item)
    writeLocalFavorites(list)
  }
  return item
}

async function removeFavorite(restaurantId) {
  const app = getApp()
  const user = getLocalUser()
  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('favorites').where({
        userId: user.openid,
        restaurantId
      }).get()
      await Promise.all((res.data || []).map((d) => db.collection('favorites').doc(d._id).remove()))
    } catch (e) {
      console.warn('cloud remove favorite failed', e)
    }
  }
  writeLocalFavorites(readLocalFavorites().filter((f) => f.restaurantId !== restaurantId))
}

module.exports = {
  listFavorites,
  isFavorited,
  addFavorite,
  removeFavorite
}
