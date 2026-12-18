/** 餐馆类型与状态常量 */
const RESTAURANT_TYPES = [
  '中餐',
  '火锅',
  '烧烤',
  '日料',
  '韩料',
  '西餐',
  '粤菜',
  '川菜',
  '面馆',
  '甜品',
  '咖啡',
  '小吃',
  '自助',
  '其他'
]

const STATUS = {
  EATEN: 'eaten',
  WANT: 'want'
}

const STATUS_LABEL = {
  eaten: '已吃',
  want: '想吃'
}

const SORT_OPTIONS = [
  { key: 'time_desc', label: '最新添加' },
  { key: 'time_asc', label: '最早添加' },
  { key: 'score_desc', label: '评分从高到低' },
  { key: 'score_asc', label: '评分从低到高' },
  { key: 'name_asc', label: '名称 A-Z' }
]

const GROUP_OPTIONS = [
  { key: 'none', label: '不分组' },
  { key: 'type', label: '按类型' },
  { key: 'score', label: '按评分' }
]

module.exports = {
  RESTAURANT_TYPES,
  STATUS,
  STATUS_LABEL,
  SORT_OPTIONS,
  GROUP_OPTIONS
}
