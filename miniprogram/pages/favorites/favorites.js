const { listFavorites, removeFavorite } = require('../../utils/favorite')
const { openNavigation, formatDate } = require('../../utils/util')

Page({
  data: {
    list: [],
    loading: true
  },

  onShow() {
    this.load()
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh())
  },

  async load() {
    this.setData({ loading: true })
    const list = await listFavorites()
    this.setData({
      list: list.map((item) => ({
        ...item,
        dateText: formatDate(item.createdAt),
        stars: [1, 2, 3, 4, 5].map((n) => n <= (item.score || 0))
      })),
      loading: false
    })
  },

  onNavigate(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.list.find((f) => f._id === id)
    if (item) openNavigation(item)
  },

  onRemove(e) {
    const restaurantId = e.currentTarget.dataset.rid
    wx.showModal({
      title: '取消收藏',
      content: '确定移除这家店吗？',
      success: async (res) => {
        if (!res.confirm) return
        await removeFavorite(restaurantId)
        this.load()
      }
    })
  },

  goShare() {
    wx.navigateTo({ url: '/pages/share/share' })
  }
})
