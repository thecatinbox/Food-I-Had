const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const MAX_LIMIT = 100

async function fetchAll(collection, where) {
  const countRes = await collection.where(where).count()
  const total = countRes.total
  const batch = Math.ceil(total / MAX_LIMIT) || 1
  const tasks = []
  for (let i = 0; i < batch; i++) {
    tasks.push(
      collection
        .where(where)
        .skip(i * MAX_LIMIT)
        .limit(MAX_LIMIT)
        .orderBy('createdAt', 'desc')
        .get()
    )
  }
  const results = await Promise.all(tasks)
  return results.reduce((acc, cur) => acc.concat(cur.data), [])
}

exports.main = async (event) => {
  const action = event.action || 'listByCode'
  const shareCode = String(event.shareCode || '').trim().toUpperCase()

  if (action === 'listByCode') {
    if (!shareCode) {
      return { ok: false, message: '缺少记录码' }
    }

    const userRes = await db.collection('users').where({ shareCode }).limit(1).get()
    if (!userRes.data || !userRes.data.length) {
      return { ok: false, message: '记录码不存在' }
    }

    const user = userRes.data[0]
    const records = await fetchAll(
      db.collection('restaurants'),
      { ownerId: user.openid }
    )

    return {
      ok: true,
      user: {
        nickName: user.nickName,
        shareCode: user.shareCode,
        openid: user.openid
      },
      records
    }
  }

  return { ok: false, message: 'unknown action' }
}
