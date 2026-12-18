const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

function genShareCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

exports.main = async (event) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const users = db.collection('users')

  if (event.action === 'updateProfile') {
    await users.where({ openid }).update({
      data: {
        nickName: event.nickName || '吃货',
        updatedAt: Date.now()
      }
    })
    return { ok: true }
  }

  const found = await users.where({ openid }).limit(1).get()
  if (found.data && found.data.length) {
    return { ok: true, user: found.data[0] }
  }

  // 确保 shareCode 唯一
  let shareCode = genShareCode()
  for (let i = 0; i < 5; i++) {
    const dup = await users.where({ shareCode }).count()
    if (dup.total === 0) break
    shareCode = genShareCode()
  }

  const user = {
    openid,
    nickName: '吃货',
    avatarUrl: '',
    shareCode,
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
  const addRes = await users.add({ data: user })
  user._id = addRes._id
  return { ok: true, user }
}
