

const app = getApp()
const db = wx.cloud.database()
const _ = db.command
const util = require('../../utils/util')

Page({
  data: {
    skeletonShow: true,
    loading: true,
    userInfo: {},
    quarter: 1,
    year: new Date().getFullYear(),
    startWeek: 1,
    endWeek: 13,
    quarterlyAvg: 0,
    maxWeeklyScore: 0,
    minWeeklyScore: 0,
    weeklyScores: []
  },

  onLoad() {
    this.loadUserInfo()
    this.loadQuarterlyScores()
  },

  onShow() {
    if (this.data.userInfo._id !== app.globalData.userId) {
      this.loadUserInfo()
      this.loadQuarterlyScores()
    }
  },
  loadUserInfo() {
    const userInfo = util.getUserInfo()

    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      })
      setTimeout(() => {
        wx.redirectTo({
          url: '/pages/employee-login/index'
        })
      }, 1500)
      return
    }

    this.setData({
      userInfo: userInfo
    })
  },
  async loadQuarterlyScores() {
    const now = new Date()
    const month = now.getMonth()
    const quarter = Math.floor(month / 3) + 1
    const year = now.getFullYear()
    try {
      const firstMonth = (quarter - 1) * 3
      const lastMonth = quarter * 3 - 1

      const firstDay = new Date(year, firstMonth, 1)
      const lastDay = new Date(year, lastMonth + 1, 0)

      const startWeek = util.getWeekNumber(firstDay)
      const endWeek = util.getWeekNumber(lastDay)

      this.setData({
        quarter: quarter,
        year: year,
        startWeek: startWeek,
        endWeek: endWeek
      })
      const weeks = []
      for (let week = startWeek; week <= endWeek; week++) {
        weeks.push(week)
      }
      const userId = this.data.userInfo._id
      const records = await db.collection('performance_records')
        .where({
          user_id: userId,
          week_number: _.in(weeks)
        })
        .orderBy('week_number', 'asc')
        .get()
      const weeklyScores = records.data.map(record => ({
        weekNumber: record.week_number,
        dateRange: this.getWeekDateRange(year, record.week_number),
        totalScore: record.total_score || 0,
        operationScore: record.operation_score || 0,
        businessScore: record.business_score || 0,
        managementScore: record.management_score || 0,
        isHighest: false,
        isLowest: false,
        trend: 0
      }))
      if (weeklyScores.length === 0) {
        this.setData({
          weeklyScores: [],
          quarterlyAvg: 0,
          maxWeeklyScore: 0,
          minWeeklyScore: 0,
          loading: false,
          skeletonShow: false
        })
        return
      }
      const totalScores = weeklyScores.map(w => w.totalScore)
      const maxScore = Math.max(...totalScores)
      const minScore = Math.min(...totalScores)
      const avgScore = Math.round((totalScores.reduce((a, b) => a + b, 0) / totalScores.length) * 100) / 100
      weeklyScores.forEach(item => {
        item.isHighest = item.totalScore === maxScore
        item.isLowest = item.totalScore === minScore
      })
      weeklyScores.forEach((item, index) => {
        if (index > 0) {
          item.trend = Math.round((item.totalScore - weeklyScores[index - 1].totalScore) * 100) / 100
        } else {
          item.trend = 0
        }
      })
      this.setData({
        weeklyScores: weeklyScores,
        quarterlyAvg: avgScore,
        maxWeeklyScore: maxScore,
        minWeeklyScore: minScore,
        loading: false,
        skeletonShow: false
      })

    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
      this.setData({
        loading: false,
        skeletonShow: false
      })
    }
  },
  getWeekDateRange(year, weekNumber) {
    const firstDayOfYear = new Date(year, 0, 1)
    const dayOfWeek = firstDayOfYear.getDay()
    let firstMonday = new Date(year, 0, 1)
    if (dayOfWeek === 0) {
      firstMonday.setDate(2)
    } else if (dayOfWeek <= 4) {
      firstMonday.setDate(1 - (dayOfWeek - 1))
    } else {
      firstMonday.setDate(1 + (8 - dayOfWeek))
    }
    const startOfWeek = new Date(firstMonday)
    startOfWeek.setDate(firstMonday.getDate() + (weekNumber - 1) * 7)

    const endOfWeek = new Date(startOfWeek)
    endOfWeek.setDate(startOfWeek.getDate() + 6)

    const formatDate = (date) => {
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${month}-${day}`
    }

    const result = `${formatDate(startOfWeek)}~${formatDate(endOfWeek)}`
    return result
  },
  onPullDownRefresh() {
    this.loadQuarterlyScores()
    wx.stopPullDownRefresh()
  }
})
