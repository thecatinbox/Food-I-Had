const {
  getRecordById,
  deleteRecord,
  lightUpRecord
} = require('../../utils/restaurant')
const { isFavorited, addFavorite, removeFavorite } = require('../../utils/favorite')
const { openNavigation, formatDate } = require('../../utils/util')
const { STATUS, STATUS_LABEL } = require('../../utils/constants')
const { getLocalUser } = require('../../utils/user')

Page({
  data: {
    id: '',
    record: null,
    stars: [],
    dishText: '',
    dateText: '',
    statusLabel: '',
    isOwner: true,
    favorited: false,
    fromShare: false,
    fromUser: null
  },

  onLoad(query) {
    this.setData({
      id: query.id || '',
      fromShare: query.from === 'share'
    })
  },

  onShow() {
    if (this.data.id) this.load()
  },

  async load() {
    const record = await getRecordById(this.data.id)
    if (!record) {
      // 可能来自好友分享的快照（收藏里）
      wx.showToast({ title: '记录不存在', icon: 'none' })
      return
    }
    const me = getLocalUser()
    const isOwner = !record.ownerId || record.ownerId === me.openid
    const favorited = await isFavorited(record._id)
    this.setData({
      record,
      isOwner,
      favorited,
      dishText: (record.dishes || []).join(' · '),
      dateText: formatDate(record.createdAt),
      statusLabel: STATUS_LABEL[record.status] || '',
      stars: [1, 2, 3, 4, 5].map((n) => n <= (record.score || 0)),
      fromUser: {
        shareCode: record.ownerShareCode,
        nickName: ''
      }
    })
  },

  onNavigate() {
    openNavigation(this.data.record)
  },

  onEdit() {
    wx.navigateTo({ url: `/pages/add/add?id=${this.data.id}` })
  },

  onDelete() {
    wx.showModal({
      title: '删除记录',
      content: '确定删除这家馆子吗？',
      confirmColor: '#D64045',
      success: async (res) => {
        if (!res.confirm) return
        await deleteRecord(this.data.id)
        wx.showToast({ title: '已删除' })
        setTimeout(() => wx.navigateBack(), 400)
      }
    })
  },

  async onLightUp() {
    wx.showModal({
      title: '点亮为已吃',
      content: '把这家想吃的馆子标记为已经吃过？',
      success: async (res) => {
        if (!res.confirm) return
        await lightUpRecord(this.data.id)
        wx.showToast({ title: '已点亮' })
        this.load()
      }
    })
  },

  async onToggleFav() {
    const { record, favorited, fromUser } = this.data
    if (favorited) {
      await removeFavorite(record._id)
      this.setData({ favorited: false })
      wx.showToast({ title: '已取消收藏', icon: 'none' })
    } else {
      await addFavorite(record, fromUser)
      this.setData({ favorited: true })
      wx.showToast({ title: '已收藏' })
    }
  },

  onPreview(e) {
    const url = e.currentTarget.dataset.url
    wx.previewImage({
      current: url,
      urls: this.data.record.photos || []
    })
  }
})
