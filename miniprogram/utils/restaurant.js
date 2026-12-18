const { STORAGE_KEYS, genId, getLocalUser } = require('./user')
const { STATUS } = require('./constants')

function getAppSafe() {
  try {
    return getApp()
  } catch (e) {
    return { globalData: { cloudReady: false } }
  }
}

function normalizeRecord(raw) {
  return {
    _id: raw._id || raw.id || genId('r'),
    ownerId: raw.ownerId || '',
    ownerShareCode: raw.ownerShareCode || '',
    name: raw.name || '',
    type: raw.type || '其他',
    dishes: raw.dishes || [],
    score: typeof raw.score === 'number' ? raw.score : 0,
    photos: raw.photos || [],
    latitude: raw.latitude || null,
    longitude: raw.longitude || null,
    address: raw.address || '',
    poiName: raw.poiName || '',
    poiId: raw.poiId || '',
    status: raw.status === STATUS.WANT ? STATUS.WANT : STATUS.EATEN,
    note: raw.note || '',
    createdAt: raw.createdAt || Date.now(),
    updatedAt: raw.updatedAt || Date.now()
  }
}

function readLocalRecords() {
  const list = wx.getStorageSync(STORAGE_KEYS.RECORDS) || []
  return list.map(normalizeRecord)
}

function writeLocalRecords(list) {
  wx.setStorageSync(STORAGE_KEYS.RECORDS, list)
}

async function listMyRecords() {
  const app = getAppSafe()
  const user = getLocalUser()

  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('restaurants')
        .where({ ownerId: user.openid })
        .orderBy('createdAt', 'desc')
        .limit(200)
        .get()
      if (res.data) {
        const records = res.data.map(normalizeRecord)
        writeLocalRecords(records)
        return records
      }
    } catch (e) {
      console.warn('cloud list failed', e)
    }
  }
  return readLocalRecords().filter((r) => r.ownerId === user.openid || !r.ownerId)
}

async function getRecordById(id) {
  const app = getAppSafe()
  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('restaurants').doc(id).get()
      if (res.data) return normalizeRecord(res.data)
    } catch (e) {
      console.warn('cloud get failed', e)
    }
  }
  const local = readLocalRecords().find((r) => r._id === id)
  if (local) return local

  // 好友分享缓存（仅本会话查看用）
  const cache = wx.getStorageSync('fih_share_cache')
  if (cache && cache.records) {
    const shared = cache.records.find((r) => r._id === id)
    if (shared) return normalizeRecord(shared)
  }

  // 收藏快照
  const favs = wx.getStorageSync(STORAGE_KEYS.FAVORITES) || []
  const fav = favs.find((f) => f.restaurantId === id || f._id === id)
  if (fav) {
    return normalizeRecord({
      _id: fav.restaurantId || fav._id,
      name: fav.name,
      type: fav.type,
      score: fav.score,
      address: fav.address,
      latitude: fav.latitude,
      longitude: fav.longitude,
      photos: fav.photos,
      ownerShareCode: fav.fromShareCode,
      status: STATUS.EATEN,
      ownerId: '__shared__'
    })
  }
  return null
}

async function saveRecord(input) {
  const user = getLocalUser()
  const app = getAppSafe()
  const now = Date.now()
  const record = normalizeRecord({
    ...input,
    ownerId: user.openid,
    ownerShareCode: user.shareCode,
    updatedAt: now,
    createdAt: input.createdAt || now
  })

  if (app.globalData.cloudReady) {
    try {
      const db = wx.cloud.database()
      const payload = { ...record }
      delete payload._id

      if (input._id && !String(input._id).startsWith('r_')) {
        await db.collection('restaurants').doc(input._id).update({
          data: {
            name: record.name,
            type: record.type,
            dishes: record.dishes,
            score: record.score,
            photos: record.photos,
            latitude: record.latitude,
            longitude: record.longitude,
            address: record.address,
            poiName: record.poiName,
            poiId: record.poiId,
            status: record.status,
            note: record.note,
            updatedAt: now
          }
        })
        record._id = input._id
      } else {
        const addRes = await db.collection('restaurants').add({ data: payload })
        record._id = addRes._id
      }
    } catch (e) {
      console.warn('cloud save failed, fallback local', e)
    }
  }

  const list = readLocalRecords()
  const idx = list.findIndex((r) => r._id === record._id || (input._id && r._id === input._id))
  if (idx >= 0) {
    list[idx] = record
  } else {
    list.unshift(record)
  }
  writeLocalRecords(list)
  return record
}

async function deleteRecord(id) {
  const app = getAppSafe()
  if (app.globalData.cloudReady) {
    try {
      await wx.cloud.database().collection('restaurants').doc(id).remove()
    } catch (e) {
      console.warn('cloud delete failed', e)
    }
  }
  writeLocalRecords(readLocalRecords().filter((r) => r._id !== id))
}

async function lightUpRecord(id) {
  const record = await getRecordById(id)
  if (!record) throw new Error('记录不存在')
  record.status = STATUS.EATEN
  record.updatedAt = Date.now()
  if (!record.score) record.score = 3
  return saveRecord(record)
}

async function listByShareCode(shareCode) {
  const code = String(shareCode || '').trim().toUpperCase()
  if (!code) return { user: null, records: [] }

  const app = getAppSafe()
  if (app.globalData.cloudReady) {
    try {
      const res = await wx.cloud.callFunction({
        name: 'share',
        data: { action: 'listByCode', shareCode: code }
      })
      if (res.result && res.result.ok) {
        return {
          user: res.result.user,
          records: (res.result.records || []).map(normalizeRecord)
        }
      }
    } catch (e) {
      console.warn('share cloud failed', e)
    }
  }

  // 本地：仅当自己的记录码匹配时可见（演示用）
  const me = getLocalUser()
  if (me.shareCode === code) {
    return {
      user: { nickName: me.nickName, shareCode: me.shareCode },
      records: readLocalRecords()
    }
  }
  return { user: null, records: [] }
}

function sortRecords(list, sortKey) {
  const arr = list.slice()
  switch (sortKey) {
    case 'time_asc':
      return arr.sort((a, b) => a.createdAt - b.createdAt)
    case 'score_desc':
      return arr.sort((a, b) => (b.score || 0) - (a.score || 0))
    case 'score_asc':
      return arr.sort((a, b) => (a.score || 0) - (b.score || 0))
    case 'name_asc':
      return arr.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh'))
    case 'time_desc':
    default:
      return arr.sort((a, b) => b.createdAt - a.createdAt)
  }
}

function groupRecords(list, groupKey) {
  if (groupKey === 'none') {
    return [{ key: 'all', title: '全部', items: list }]
  }
  if (groupKey === 'type') {
    const map = {}
    list.forEach((r) => {
      const k = r.type || '其他'
      if (!map[k]) map[k] = []
      map[k].push(r)
    })
    return Object.keys(map).sort().map((k) => ({
      key: k,
      title: k,
      items: map[k]
    }))
  }
  if (groupKey === 'score') {
    const buckets = [
      { key: '5', title: '五星', min: 5, max: 5 },
      { key: '4', title: '四星', min: 4, max: 4 },
      { key: '3', title: '三星', min: 3, max: 3 },
      { key: '2', title: '二星及以下', min: 0, max: 2 },
      { key: '0', title: '未评分', min: -1, max: -1 }
    ]
    return buckets
      .map((b) => ({
        key: b.key,
        title: b.title,
        items: list.filter((r) => {
          const s = r.score || 0
          if (b.key === '0') return !s
          return s >= b.min && s <= b.max
        })
      }))
      .filter((g) => g.items.length)
  }
  return [{ key: 'all', title: '全部', items: list }]
}

module.exports = {
  normalizeRecord,
  listMyRecords,
  getRecordById,
  saveRecord,
  deleteRecord,
  lightUpRecord,
  listByShareCode,
  sortRecords,
  groupRecords
}
