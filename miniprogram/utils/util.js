const { QQ_MAP_KEY, QQ_MAP_REFERER } = require('./mapConfig')

function showMapKeyHelp() {
  wx.showModal({
    title: '地图 Key 未配置或无效',
    content:
      '报错 “please check the key and referer” 是腾讯位置服务校验失败。请到 lbs.qq.com 申请 Key，勾选「微信小程序」并绑定你的 AppID，然后填入 miniprogram/utils/mapConfig.js。',
    showCancel: false,
    confirmText: '知道了'
  })
}

/** 打开第三方地图导航 */
function openNavigation(record) {
  if (record.latitude == null || record.longitude == null) {
    wx.showToast({ title: '暂无位置信息', icon: 'none' })
    return
  }
  wx.openLocation({
    latitude: Number(record.latitude),
    longitude: Number(record.longitude),
    name: record.poiName || record.name || '目标餐馆',
    address: record.address || '',
    scale: 16,
    fail: (err) => {
      console.warn('openLocation fail', err)
      const msg = (err && err.errMsg) || ''
      if (/key|referer/i.test(msg)) {
        showMapKeyHelp()
      } else {
        wx.showToast({ title: '打开地图失败，请用真机预览', icon: 'none' })
      }
    }
  })
}

/**
 * 打开腾讯位置服务「地图选点」插件。
 * 选点结果要在页面 onShow 里用 consumeChosenPlace() 取回。
 */
function openMapPicker(center) {
  if (!QQ_MAP_KEY) {
    showMapKeyHelp()
    return Promise.reject(new Error('QQ_MAP_KEY missing'))
  }

  let url =
    'plugin://chooseLocation/index?key=' +
    encodeURIComponent(QQ_MAP_KEY) +
    '&referer=' +
    encodeURIComponent(QQ_MAP_REFERER || '吃过的馆子')

  if (center && center.latitude != null && center.longitude != null) {
    url +=
      '&location=' +
      encodeURIComponent(
        JSON.stringify({
          latitude: Number(center.latitude),
          longitude: Number(center.longitude)
        })
      )
  }

  // 餐馆相关分类，方便选店
  url += '&category=' + encodeURIComponent('美食,餐饮,小吃快餐')

  return new Promise((resolve, reject) => {
    wx.navigateTo({
      url,
      success: () => resolve(),
      fail: (err) => {
        console.warn('open map picker fail', err)
        const msg = (err && err.errMsg) || ''
        if (/plugin|未找到|not found/i.test(msg)) {
          wx.showModal({
            title: '未添加地图选点插件',
            content:
              '请到微信公众平台 → 设置 → 第三方设置 → 插件管理，添加「腾讯位置服务地图选点」，并在 app.json 中声明插件后重试。',
            showCancel: false
          })
        } else if (/key|referer/i.test(msg)) {
          showMapKeyHelp()
        } else {
          wx.showToast({ title: '无法打开选点，请用真机', icon: 'none' })
        }
        reject(err)
      }
    })
  })
}

/**
 * 从选点插件取回结果（在 add 页 onShow 调用）。
 * 确认选点返回对象；取消则返回 null。
 */
function consumeChosenPlace() {
  try {
    const chooseLocation = requirePlugin('chooseLocation')
    const loc = chooseLocation.getLocation()
    if (!loc) return null
    // 用完清空，避免下次 onShow 重复写入
    if (typeof chooseLocation.setLocation === 'function') {
      chooseLocation.setLocation(null)
    }
    return {
      latitude: loc.latitude,
      longitude: loc.longitude,
      address: loc.address || '',
      poiName: loc.name || '',
      name: loc.name || ''
    }
  } catch (e) {
    console.warn('consumeChosenPlace', e)
    return null
  }
}

/** 兼容旧调用：优先走插件；无 Key 时尝试原生选点并提示 */
function chooseRealPlace(center) {
  if (QQ_MAP_KEY) {
    return openMapPicker(center).then(() => null)
  }

  return new Promise((resolve, reject) => {
    wx.chooseLocation({
      success: (res) => {
        resolve({
          latitude: res.latitude,
          longitude: res.longitude,
          address: res.address || '',
          poiName: res.name || '',
          name: res.name || ''
        })
      },
      fail: (err) => {
        const msg = (err && err.errMsg) || ''
        if (/key|referer/i.test(msg)) {
          showMapKeyHelp()
        } else if (msg.indexOf('auth deny') >= 0) {
          wx.showModal({
            title: '需要位置权限',
            content: '请在设置中开启位置权限，以便关联真实餐馆',
            confirmText: '去设置',
            success: (r) => {
              if (r.confirm) wx.openSetting()
            }
          })
        } else if (msg.indexOf('cancel') < 0) {
          wx.showToast({ title: '选点失败，建议真机 + 配置地图 Key', icon: 'none' })
        }
        reject(err)
      }
    })
  })
}

/** 获取当前经纬度 */
function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      success: (res) => {
        resolve({
          latitude: res.latitude,
          longitude: res.longitude
        })
      },
      fail: (err) => {
        const msg = (err && err.errMsg) || ''
        if (msg.indexOf('auth deny') >= 0) {
          wx.showModal({
            title: '需要位置权限',
            content: '请开启位置权限以自动记录餐馆坐标',
            confirmText: '去设置',
            success: (r) => {
              if (r.confirm) wx.openSetting()
            }
          })
        } else if (/key|referer/i.test(msg)) {
          showMapKeyHelp()
        }
        reject(err)
      }
    })
  })
}

/** 上传图片到云存储，失败则保留本地临时路径（仅本机可见） */
async function uploadPhotos(tempPaths) {
  const app = getApp()
  if (!tempPaths || !tempPaths.length) return []

  if (!app.globalData.cloudReady) {
    return tempPaths.slice()
  }

  const uploaded = []
  for (let i = 0; i < tempPaths.length; i++) {
    const path = tempPaths[i]
    if (path.indexOf('cloud://') === 0 || path.indexOf('http') === 0) {
      uploaded.push(path)
      continue
    }
    try {
      const cloudPath = `restaurants/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}.jpg`
      const res = await wx.cloud.uploadFile({
        cloudPath,
        filePath: path
      })
      uploaded.push(res.fileID)
    } catch (e) {
      console.warn('upload failed', e)
      uploaded.push(path)
    }
  }
  return uploaded
}

function formatDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

module.exports = {
  openNavigation,
  openMapPicker,
  consumeChosenPlace,
  chooseRealPlace,
  getCurrentLocation,
  uploadPhotos,
  formatDate
}
