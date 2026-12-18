const { listByShareCode, sortRecords } = require('../../utils/restaurant')
const { addFavorite, isFavorited } = require('../../utils/favorite')
const { formatDate } = require('../../utils/util')
const { getLocalUser } = require('../../utils/user')

Page({
  data: {
    code: '',
    loading: false,
    searched: false,
    user: null,
    tab: 'eaten',
    records: [],
    displayList: [],
    errorMsg: ''
  },

  onLoad(query) {
    if (query.code) {
      this.setData({ code: String(query.code).toUpperCase() })
      this.onSearch()
    }
  },

  onCodeInput(e) {
    this.setData({ code: e.detail.value.toUpperCase() })
  },

  async onSearch() {
    const code = (this.data.code || '').trim().toUpperCase()
    if (code.length < 4) {
      wx.showToast({ title: '请输入完整记录码', icon: 'none' })
      return
    }

    const me = getLocalUser()
    if (code === me.shareCode) {
      // 自己的码，提示去首页
    }

    this.setData({ loading: true, errorMsg: '', searched: true })
    try {
      const { user, records } = await listByShareCode(code)
      if (!user) {
        this.setData({
          user: null,
          records: [],
          displayList: [],
          loading: false,
          errorMsg: '未找到该记录码。请确认对方已开通云开发并分享了正确的码。'
        })
        return
      }

      // 缓存到本地，供详情页读取好友记录
      wx.setStorageSync('fih_share_cache', {
        code,
        user,
        records,
        cachedAt: Date.now()
      })

      this.setData({ user, records, loading: false })
      this.applyTab()
    } catch (e) {
      console.error(e)
      this.setData({
        loading: false,
        errorMsg: '查询失败，请稍后重试'
      })
    }
  },

  applyTab() {
    const filtered = this.data.records.filter((r) =>
      this.data.tab === 'want' ? r.status === 'want' : r.status === 'eaten'
    )
    const sorted = sortRecords(filtered, 'score_desc')
    this.setData({
      displayList: sorted.map((item) => ({
        ...item,
        dateText: formatDate(item.createdAt),
        dishText: (item.dishes || []).join(' · '),
        stars: [1, 2, 3, 4, 5].map((n) => n <= (item.score || 0))
      }))
    })
  },

  onTabChange(e) {
    this.setData({ tab: e.currentTarget.dataset.tab })
    this.applyTab()
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}&from=share` })
  },

  async onFav(e) {
    const id = e.currentTarget.dataset.id
    const record = this.data.records.find((r) => r._id === id)
    if (!record) return
    const already = await isFavorited(id)
    if (already) {
      wx.showToast({ title: '已在收藏中', icon: 'none' })
      return
    }
    await addFavorite(record, this.data.user)
    wx.showToast({ title: '已收藏' })
  }
})
