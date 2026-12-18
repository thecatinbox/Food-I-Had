const {
  listMyRecords,
  sortRecords,
  groupRecords
} = require('../../utils/restaurant')
const { STATUS, SORT_OPTIONS, GROUP_OPTIONS } = require('../../utils/constants')
const { formatDate } = require('../../utils/util')

Page({
  data: {
    tab: 'eaten',
    sortKey: 'time_desc',
    groupKey: 'none',
    sortLabel: '最新添加',
    groupLabel: '不分组',
    sortOptions: SORT_OPTIONS,
    groupOptions: GROUP_OPTIONS,
    groups: [],
    total: 0,
    loading: true
  },

  onShow() {
    this.loadList()
  },

  onPullDownRefresh() {
    this.loadList().finally(() => wx.stopPullDownRefresh())
  },

  async loadList() {
    this.setData({ loading: true })
    try {
      const all = await listMyRecords()
      const filtered = all.filter((r) =>
        this.data.tab === 'want' ? r.status === STATUS.WANT : r.status === STATUS.EATEN
      )
      const sorted = sortRecords(filtered, this.data.sortKey)
      const groups = groupRecords(sorted, this.data.groupKey).map((g) => ({
        ...g,
        items: g.items.map((item) => ({
          ...item,
          dateText: formatDate(item.createdAt),
          dishText: (item.dishes || []).join(' · '),
          stars: [1, 2, 3, 4, 5].map((n) => n <= (item.score || 0))
        }))
      }))
      this.setData({ groups, total: filtered.length, loading: false })
    } catch (e) {
      console.error(e)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab
    if (tab === this.data.tab) return
    this.setData({ tab })
    this.loadList()
  },

  onSortChange(e) {
    const idx = Number(e.detail.value)
    const opt = SORT_OPTIONS[idx]
    this.setData({ sortKey: opt.key, sortLabel: opt.label })
    this.loadList()
  },

  onGroupChange(e) {
    const idx = Number(e.detail.value)
    const opt = GROUP_OPTIONS[idx]
    this.setData({ groupKey: opt.key, groupLabel: opt.label })
    this.loadList()
  },

  goAdd() {
    const status = this.data.tab === 'want' ? 'want' : 'eaten'
    wx.navigateTo({ url: `/pages/add/add?status=${status}` })
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
  }
})
