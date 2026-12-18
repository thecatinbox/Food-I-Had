const { RESTAURANT_TYPES, STATUS } = require('../../utils/constants')
const { getRecordById, saveRecord } = require('../../utils/restaurant')
const {
  chooseRealPlace,
  consumeChosenPlace,
  getCurrentLocation,
  uploadPhotos
} = require('../../utils/util')

Page({
  data: {
    id: '',
    name: '',
    type: '中餐',
    typeIndex: 0,
    types: RESTAURANT_TYPES,
    dishesText: '',
    score: 4,
    stars: [1, 2, 3, 4, 5],
    photos: [],
    latitude: null,
    longitude: null,
    address: '',
    poiName: '',
    poiId: '',
    status: STATUS.EATEN,
    note: '',
    locating: false,
    saving: false,
    isEdit: false
  },

  onLoad(query) {
    const status = query.status === 'want' ? STATUS.WANT : STATUS.EATEN
    this.setData({
      status,
      score: status === STATUS.WANT ? 0 : 4
    })
    wx.setNavigationBarTitle({
      title: status === STATUS.WANT ? '想吃清单' : '记一家馆子'
    })

    if (query.id) {
      this.loadRecord(query.id)
    } else {
      this.autoLocate()
    }
  },

  onShow() {
    // 从腾讯地图选点插件返回时取结果
    const place = consumeChosenPlace()
    if (!place) return
    this.setData({
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.address,
      poiName: place.poiName,
      name: this.data.name || place.name
    })
  },

  async loadRecord(id) {
    const rec = await getRecordById(id)
    if (!rec) {
      wx.showToast({ title: '记录不存在', icon: 'none' })
      return
    }
    const typeIndex = Math.max(0, RESTAURANT_TYPES.indexOf(rec.type))
    this.setData({
      id: rec._id,
      isEdit: true,
      name: rec.name,
      type: rec.type,
      typeIndex,
      dishesText: (rec.dishes || []).join('、'),
      score: rec.score || 0,
      photos: rec.photos || [],
      latitude: rec.latitude,
      longitude: rec.longitude,
      address: rec.address,
      poiName: rec.poiName,
      poiId: rec.poiId,
      status: rec.status,
      note: rec.note || ''
    })
  },

  async autoLocate() {
    this.setData({ locating: true })
    try {
      const loc = await getCurrentLocation()
      this.setData({
        latitude: loc.latitude,
        longitude: loc.longitude,
        locating: false
      })
    } catch (e) {
      this.setData({ locating: false })
    }
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value })
  },

  onDishesInput(e) {
    this.setData({ dishesText: e.detail.value })
  },

  onNoteInput(e) {
    this.setData({ note: e.detail.value })
  },

  onTypeChange(e) {
    const typeIndex = Number(e.detail.value)
    this.setData({
      typeIndex,
      type: RESTAURANT_TYPES[typeIndex]
    })
  },

  onScoreTap(e) {
    if (this.data.status === STATUS.WANT) return
    const score = Number(e.currentTarget.dataset.score)
    this.setData({ score })
  },

  onStatusSwitch(e) {
    const status = e.currentTarget.dataset.status
    this.setData({
      status,
      score: status === STATUS.WANT ? 0 : (this.data.score || 4)
    })
  },

  async onChoosePlace() {
    try {
      const center =
        this.data.latitude != null
          ? { latitude: this.data.latitude, longitude: this.data.longitude }
          : null
      const place = await chooseRealPlace(center)
      // 走插件时返回 null，结果在 onShow 里消费
      if (!place) return
      this.setData({
        latitude: place.latitude,
        longitude: place.longitude,
        address: place.address,
        poiName: place.poiName,
        name: this.data.name || place.name
      })
    } catch (e) {
      // 用户取消或未配置 Key
    }
  },

  onChoosePhoto() {
    const remain = 9 - this.data.photos.length
    if (remain <= 0) {
      wx.showToast({ title: '最多 9 张', icon: 'none' })
      return
    }
    wx.chooseMedia({
      count: remain,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const paths = (res.tempFiles || []).map((f) => f.tempFilePath)
        this.setData({ photos: this.data.photos.concat(paths) })
      }
    })
  },

  onRemovePhoto(e) {
    const idx = Number(e.currentTarget.dataset.index)
    const photos = this.data.photos.slice()
    photos.splice(idx, 1)
    this.setData({ photos })
  },

  onPreviewPhoto(e) {
    const url = e.currentTarget.dataset.url
    const photos = this.data.photos || []
    if (!photos.length) return
    wx.previewImage({
      current: url,
      urls: photos
    })
  },

  async onSave() {
    const name = (this.data.name || '').trim()
    if (!name) {
      wx.showToast({ title: '请填写餐馆名称', icon: 'none' })
      return
    }
    if (this.data.saving) return
    this.setData({ saving: true })
    wx.showLoading({ title: '保存中', mask: true })

    try {
      const dishes = (this.data.dishesText || '')
        .split(/[,，、\s]+/)
        .map((s) => s.trim())
        .filter(Boolean)
      const photos = await uploadPhotos(this.data.photos)

      await saveRecord({
        _id: this.data.id || undefined,
        name,
        type: this.data.type,
        dishes,
        score: this.data.status === STATUS.WANT ? 0 : this.data.score,
        photos,
        latitude: this.data.latitude,
        longitude: this.data.longitude,
        address: this.data.address,
        poiName: this.data.poiName,
        poiId: this.data.poiId,
        status: this.data.status,
        note: this.data.note
      })

      wx.hideLoading()
      wx.showToast({ title: '已保存', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 500)
    } catch (e) {
      console.error(e)
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'none' })
      this.setData({ saving: false })
    }
  }
})
