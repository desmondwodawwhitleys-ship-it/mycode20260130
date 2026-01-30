
const cloud = require('../../utils/cloud')
const util = require('../../utils/util')

Page({
  data: {
    statsList: [],
    startDate: '',
    endDate: '',
    period: 'quarter'
  },

  onLoad(options) {
    if (options.period) {
      this.setData({ period: options.period })
    }
    this.initData()
  },

  onShow() {
    this.loadStats()
  },
  initData() {
    const now = new Date()
    let startDate, endDate

    switch (this.data.period) {
      case 'week':
        const dayOfWeek = now.getDay()
        startDate = new Date(now)
        startDate.setDate(now.getDate() - dayOfWeek + 1)
        startDate.setHours(0, 0, 0, 0)

        endDate = new Date(startDate)
        endDate.setDate(startDate.getDate() + 6)
        endDate.setHours(23, 59, 59, 999)
        break
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        startDate.setHours(0, 0, 0, 0)

        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
        endDate.setHours(23, 59, 59, 999)
        break
      case 'quarter':
      default:
        const quarter = Math.floor(now.getMonth() / 3)
        startDate = new Date(now.getFullYear(), quarter * 3, 1)
        startDate.setHours(0, 0, 0, 0)

        endDate = new Date(now.getFullYear(), quarter * 3 + 3, 0)
        endDate.setHours(23, 59, 59, 999)
        break
    }

    this.setData({
      startDate: util.formatDate(startDate),
      endDate: util.formatDate(endDate)
    })
  },
  async loadStats() {
    util.showLoading('加载中...')

    try {
      const { startDate, endDate, period } = this.data
      const weekCount = this.getWeekCountInRange(new Date(startDate), new Date(endDate))

      const stats = await cloud.getTeamStats({
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        period: period,
        weekCount: weekCount
      })

      const statsList = Object.keys(stats).map(code => ({
        code,
        ...stats[code],
        rate: parseFloat(stats[code].rate)
      })).sort((a, b) => b.rate - a.rate)

      this.setData({ statsList })
    } catch (err) {
    } finally {
      util.hideLoading()
    }
  },
  getWeekCountInRange(startDate, endDate) {
    const diffTime = endDate - startDate
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    const weekCount = Math.ceil(diffDays / 7)

    return Math.max(weekCount, 1)
  },
  onStatTap(e) {
    const item = e.currentTarget.dataset.item
  },
  onPullDownRefresh() {
    this.loadStats().then(() => {
      wx.stopPullDownRefresh()
    })
  }
})
