

const app = getApp()
const db = wx.cloud.database()
const _ = db.command
const { EMPLOYEE_NAMES, POSITION_GROUPS } = require('../../utils/constants.js')
const util = require('../../utils/util.js')

/**
 * 去重员工数据，保留每个 realName 最新的记录
 * @param {Array} users - 员工列表
 * @returns {Array} 去重后的员工列表
 */
function deduplicateUsers(users) {
  const uniqueUserMap = new Map()

  users.forEach(user => {
    const name = user.realName
    if (!name) return

    const existing = uniqueUserMap.get(name)
    if (!existing || user.createTime > existing.createTime) {
      uniqueUserMap.set(name, user)
    }
  })

  return Array.from(uniqueUserMap.values())
}

/**
 * 根据员工姓名获取职位
 * @param {String} name - 员工姓名
 * @returns {String} 职位
 */
function getEmployeePosition(name) {
  for (const [position, names] of Object.entries(POSITION_GROUPS)) {
    if (names.includes(name)) {
      return position;
    }
  }
  return '';
}

Page({
  data: {
    activeTab: 'ranking',
    filterPeriod: 'week',
    averagePeriod: 'week',
    rankingPeriod: 'week',
    personalPeriod: 'week',
    weekQueryMode: false,
    selectedWeek: '',
    weeks: [],
    showWeekRanking: false,
    loading: true,
    skeletonShow: true,
    isGuest: false,
    isAnonymousMode: false,
    showJoinTeamModal: false,
    teamSecretKey: '',
    memberName: '',
    positionIndex: -1,
    positions: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    canLogout: false,
    updateTime: '',
    currentUserId: null,
    currentUserName: null,
    currentUserPosition: null,
    allRankings: [],
    topProducts: [],
    personalProducts: [],
    teamProgressBase: [
      { name: '企微添客', current: 245, target: 5, unit: '个' },
      { name: '三方绑卡', current: 26, target: 30, unit: '个' },
      { name: '兴农通', current: 5, target: 5, unit: '个' },
      { name: '升金有余', current: 15, target: 15, unit: '个' },
      { name: '闭环信用卡', current: 132, target: 12, unit: '张' },
      { name: '对公开户', current: 2, target: 2, unit: '户' },
      { name: '普惠拓户', current: 1, target: 1, unit: '户' },
      { name: '个人理财', current: 40, target: 50, unit: '万元' },
      { name: '信用贷款', current: 4, target: 5, unit: '户' },
      { name: '柜台债', current: 8, target: 10, unit: '个' },
      { name: '法人理财', current: 0, target: 5, unit: '万元' }
    ]
  },

  onLoad(options) {
    this.util = require('../../utils/util')
    const userInfo = this.util.getUserInfo()
    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'none',
        duration: 2000
      })
      setTimeout(() => {
        wx.reLaunch({
          url: '/pages/employee-login/index'
        })
      }, 2000)
      return
    }
    const isGuest = userInfo && userInfo.role === 2 && (userInfo.realName === '游客' || userInfo.position === '访客')
    const canLogout = !isGuest && !!userInfo._id
    this.setData({
      isGuest: isGuest,
      currentUserId: userInfo._id,
      currentUserName: userInfo.realName || userInfo.name,
      currentUserPosition: userInfo.position,
      skeletonShow: true,
      loading: true,
      canLogout: canLogout
    })
    this.calculateWeekNumber()
    this.loadRankingData()
    this.loadTeamProgress()
    this.loadAverageScores()
  },

  onShow() {
    const userInfo = this.util.getUserInfo()

    if (userInfo) {
      const isGuest = userInfo.role === 2 && (userInfo.realName === '游客' || userInfo.position === '访客')

      this.setData({
        isGuest: isGuest,
        currentUserId: userInfo._id,
        currentUserName: userInfo.realName || userInfo.name,
        currentUserPosition: userInfo.position
      })
    }

    this.loadRankingData()
    this.loadTeamProgress()
    this.loadAverageScores()
  },

  onPullDownRefresh() {
    this.loadRankingData()
    this.loadTeamProgress()
    wx.stopPullDownRefresh()
  },
  calculateWeekNumber() {
    const now = new Date()
    const year = now.getFullYear()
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

    const daysDiff = Math.floor((now - firstMonday) / (1000 * 60 * 60 * 24))
    const weekNumber = Math.ceil(daysDiff / 7) + 1

    this.setData({ weekNumber })
  },
  formatDate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },
  setUpdateTime() {
    const now = new Date()
    const updateTime = now.toLocaleString('zh-CN', {
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
    this.setData({ updateTime })
  },
  async loadRankingData() {
    this.setUpdateTime()

    try {
      if (this.data.weekQueryMode) {
        this.setData({
          loading: false,
          skeletonShow: false
        })
        return
      }

      let allRankings = []

      if (this.data.rankingPeriod === 'week') {
        allRankings = await this.loadWeekRanking()
      } else if (this.data.rankingPeriod === 'month') {
        allRankings = await this.loadMonthRanking()
      } else if (this.data.rankingPeriod === 'quarter') {
        allRankings = await this.loadQuarterRanking()
      }
      if (!allRankings || !Array.isArray(allRankings)) {
        allRankings = []
      }
      allRankings.forEach((item, index) => {
        item.rank = index + 1
      })
      this.setData({
        allRankings: allRankings,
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
  async loadWeekRanking(weekNumberOverride = null) {
    const now = new Date()
    const year = now.getFullYear()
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
    let weekNumber = weekNumberOverride
    if (weekNumber === null) {
      const daysDiff = Math.floor((now - firstMonday) / (1000 * 60 * 60 * 24))
      weekNumber = Math.ceil(daysDiff / 7) + 1
    }
    try {
      const res = await wx.cloud.callFunction({
        name: 'getRanking',
        data: {
          weekNumber: weekNumber
        }
      })
      if (res.result.code !== 0) {
        throw new Error(res.result.message)
      }
      const { positionGroups } = res.result.data || { positionGroups: {} }
      let allRankings = []
      const positions = ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理']

      for (const pos of positions) {
        if (positionGroups[pos] && positionGroups[pos].length > 0) {
          allRankings = allRankings.concat(positionGroups[pos].map(item => {
            const user = item.user[0]
            return {
              id: user._id,
              name: user.name || user.realName,
              realName: user.realName,
              position: user.position,
              avatar: user.avatar || '',
              weeklyScore: item.total_score || 0,
              rank: item.rank || 0,
              rankChange: 0,
              dataSource: '云函数',
              isMe: this.data.currentUserId === user._id
            }
          }));
        }
      }

      return allRankings.sort((a, b) => b.weeklyScore - a.weeklyScore)
    } catch (err) {
      try {
        return await this.loadRankingDataFallback('week')
      } catch (fallbackErr) {
        return []
      }
    }
  },
  async loadMonthRanking() {
    const now = new Date()
    const month = now.getMonth()
    const year = now.getFullYear()
    const getWeekNumber = (date) => {
      const year = date.getFullYear()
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

      const daysDiff = Math.floor((date - firstMonday) / (1000 * 60 * 60 * 24))
      return Math.ceil(daysDiff / 7) + 1
    }

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const firstWeek = getWeekNumber(firstDay)
    const lastWeek = getWeekNumber(lastDay)

    const weeksToQuery = []
    for (let week = firstWeek; week <= lastWeek; week++) {
      weeksToQuery.push(week)
    }

      try {
        const db = wx.cloud.database()
        const usersRes = await db.collection('users').where({ role: 0 }).get()
        const uniqueUsers = deduplicateUsers(usersRes.data)
        const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName))
        const missingEmployees = EMPLOYEE_NAMES.filter(name =>
          !employees.find(e => e.realName === name)
        )
        if (missingEmployees.length > 0) {
          missingEmployees.forEach(name => {
            const position = getEmployeePosition(name);

            employees.push({
              _id: `temp_${name}`,
              realName: name,
              position: position,
              role: 0,
              avatar: '',
              createTime: Date.now()
            });
          });
        }

        const employeeIds = employees.map(emp => emp._id)
        const records = await db.collection('performance_records')
          .where({
            week_number: _.in(weeksToQuery),
            user_id: _.in(employeeIds)
          })
          .get()
        const scoreMap = {}
        records.data.forEach(record => {
          if (!scoreMap[record.user_id]) {
            scoreMap[record.user_id] = { totalScore: 0, count: 0 }
          }
          scoreMap[record.user_id].totalScore += record.total_score || 0
          scoreMap[record.user_id].count++
        })
        const defaultScores = {
          '客服经理': 70,
          '大堂经理': 60,
          '个人客户经理': 50,
          '普惠客户经理': 50
        }
        const weekCount = weeksToQuery.length
        const rankings = employees.map(emp => {
          const scoreData = scoreMap[emp._id]
          const monthScore = scoreData ? Math.round((scoreData.totalScore / weekCount) * 100) / 100 : (defaultScores[emp.position] || 0)

          return {
            id: emp._id,
            name: emp.name || emp.realName || emp.nickName || '',
            realName: emp.realName || emp.nickName || emp.name || '',
            position: emp.position,
            avatar: emp.avatar || '',
            weeklyScore: monthScore,
            rank: 0,
            rankChange: 0,
            dataSource: '数据库',
            isMe: this.data.currentUserId === emp._id
          }
        }).sort((a, b) => b.weeklyScore - a.weeklyScore)

        return rankings
      } catch (err) {
        return await this.loadRankingDataFallback('month')
      }
  },
  async loadQuarterRanking() {
    const now = new Date()
    const month = now.getMonth()
    const year = now.getFullYear()
    const quarter = Math.floor(month / 3)
    const firstMonth = quarter * 3
    const lastMonth = quarter * 3 + 2
    const getWeekNumber = (date) => {
      const year = date.getFullYear()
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

      const daysDiff = Math.floor((date - firstMonday) / (1000 * 60 * 60 * 24))
      return Math.ceil(daysDiff / 7) + 1
    }

    const firstDay = new Date(year, firstMonth, 1)
    const lastDay = new Date(year, lastMonth + 1, 0)
    const firstWeek = getWeekNumber(firstDay)
    const lastWeek = getWeekNumber(lastDay)

    const weeksToQuery = []
    for (let week = firstWeek; week <= lastWeek; week++) {
      weeksToQuery.push(week)
    }

      try {
        const db = wx.cloud.database()
        const usersRes = await db.collection('users').where({ role: 0 }).get()
        const uniqueUsers = deduplicateUsers(usersRes.data)
        const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName))
        const missingEmployees = EMPLOYEE_NAMES.filter(name =>
          !employees.find(e => e.realName === name)
        )
        if (missingEmployees.length > 0) {
          missingEmployees.forEach(name => {
            const position = getEmployeePosition(name);

            employees.push({
              _id: `temp_${name}`,
              realName: name,
              position: position,
              role: 0,
              avatar: '',
              createTime: Date.now()
            });
          });
        }

        const employeeIds = employees.map(emp => emp._id)
        const records = await db.collection('performance_records')
          .where({
            week_number: _.in(weeksToQuery),
            user_id: _.in(employeeIds)
          })
          .get()
        const scoreMap = {}
        records.data.forEach(record => {
          if (!scoreMap[record.user_id]) {
            scoreMap[record.user_id] = { totalScore: 0, count: 0 }
          }
          scoreMap[record.user_id].totalScore += record.total_score || 0
          scoreMap[record.user_id].count++
        })
        const defaultScores = {
          '客服经理': 70,
          '大堂经理': 60,
          '个人客户经理': 50,
          '普惠客户经理': 50
        }
        const weekCount = weeksToQuery.length
        const rankings = employees.map(emp => {
          const scoreData = scoreMap[emp._id]
          const quarterScore = scoreData ? Math.round((scoreData.totalScore / weekCount) * 100) / 100 : (defaultScores[emp.position] || 0)

          return {
            id: emp._id,
            name: emp.name || emp.realName || emp.nickName || '',
            realName: emp.realName || emp.nickName || emp.name || '',
            position: emp.position,
            avatar: emp.avatar || '',
            weeklyScore: quarterScore,
            rank: 0,
            rankChange: 0,
            dataSource: '数据库',
            isMe: this.data.currentUserId === emp._id
          }
        }).sort((a, b) => b.weeklyScore - a.weeklyScore)

        return rankings
      } catch (err) {
        return await this.loadRankingDataFallback('quarter')
      }
  },
  async loadRankingDataFallback(period = 'week') {
    const db = wx.cloud.database()
    const _ = db.command
    const usersRes = await db.collection('users')
      .where({ role: 0 })
      .get()
    const uniqueUsers = deduplicateUsers(usersRes.data)
    const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName))
    const missingEmployees = EMPLOYEE_NAMES.filter(name =>
      !employees.find(e => e.realName === name)
    )
    if (missingEmployees.length > 0) {
      missingEmployees.forEach(name => {
        const position = getEmployeePosition(name);

        employees.push({
          _id: `temp_${name}`,
          realName: name,
          position: position,
          role: 0,
          avatar: '',
          createTime: Date.now()
        });
      });
    }

    const employeeIds = employees.map(emp => emp._id)
    const defaultScores = {
      '客服经理': 70,
      '大堂经理': 60,
      '个人客户经理': 50,
      '普惠客户经理': 50
    }

    if (period === 'week') {
      const now = new Date()
      const dayOfWeek = now.getDay()
      const startOfWeek = new Date(now)
      let daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      startOfWeek.setDate(now.getDate() - daysToMonday)
      startOfWeek.setHours(0, 0, 0, 0)

      const endOfWeek = new Date(startOfWeek)
      endOfWeek.setDate(startOfWeek.getDate() + 6)
      endOfWeek.setHours(23, 59, 59, 999)

      const startDateStr = util.formatDate(startOfWeek)
      const endDateStr = util.formatDate(endOfWeek)
      const thisWeekGradesRes = await db.collection('grades')
        .where({
          date: _.and([_.gte(startDateStr), _.lte(endDateStr)]),
          employeeId: _.in(employeeIds)
        })
        .get()
      let gradesRes = thisWeekGradesRes
      if (thisWeekGradesRes.data.length === 0) {
        const recentStart = new Date(now)
        recentStart.setDate(now.getDate() - 7)
        recentStart.setHours(0, 0, 0, 0)
        const recentEnd = new Date(now)
        recentEnd.setHours(23, 59, 59, 999)

        const queryStartDate = util.formatDate(recentStart)
        const queryEndDate = util.formatDate(recentEnd)

        gradesRes = await db.collection('grades')
          .where({
            date: _.and([_.gte(queryStartDate), _.lte(queryEndDate)]),
            employeeId: _.in(employeeIds)
          })
          .get()
      }
      const gradeScoreMap = {}
      gradesRes.data.forEach(grade => {
        const gradeTime = grade.updateTime || grade.createTime || 0
        const gradeId = grade.employeeId

        if (!gradeScoreMap[gradeId]) {
          gradeScoreMap[gradeId] = {
            totalScore: grade.totalScore || 0,
            updateTime: gradeTime,
            date: grade.date
          }
        } else {
          const existingTime = gradeScoreMap[gradeId].updateTime || 0
          if (gradeTime > existingTime) {
            gradeScoreMap[gradeId] = {
              totalScore: grade.totalScore || 0,
              updateTime: gradeTime,
              date: grade.date
            }
          }
        }
      })
        const rankings = employees.map(emp => {
          let weeklyScore = 0
          let dataSource = ''

          if (gradeScoreMap[emp._id]) {
            const gradeData = gradeScoreMap[emp._id]
            weeklyScore = Math.round(gradeData.totalScore * 100) / 100
            dataSource = '数据库'
          } else {
            weeklyScore = defaultScores[emp.position] || 0
            dataSource = '默认分'
          }

          const isMe = this.data.currentUserId === emp._id

          return {
            id: emp._id,
            name: emp.name || emp.realName || emp.nickName || '',
            realName: emp.realName || emp.nickName || emp.name || '',
            position: emp.position,
            avatar: emp.avatar || '',
            weeklyScore: weeklyScore,
            rank: 0,
            rankChange: 0,
            dataSource: dataSource,
            isMe: isMe
          }
        }).sort((a, b) => b.weeklyScore - a.weeklyScore)

      return rankings
    } else if (period === 'month' || period === 'quarter') {
      const now = new Date()
      let startDate, endDate

      if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      } else {
        const quarter = Math.floor(now.getMonth() / 3)
        startDate = new Date(now.getFullYear(), quarter * 3, 1)
        endDate = new Date(now.getFullYear(), quarter * 3 + 3, 0)
      }
      const startOfYear = new Date(now.getFullYear(), 0, 1)
      const diffStart = startDate - startOfYear
      const diffEnd = endDate - startOfYear
      const oneWeek = 1000 * 60 * 60 * 24 * 7
      const firstWeek = Math.ceil((diffStart / oneWeek) + 1)
      const lastWeek = Math.ceil((diffEnd / oneWeek) + 1)
      const weekCount = lastWeek - firstWeek + 1

      const startDateStr = util.formatDate(startDate)
      const endDateStr = util.formatDate(endDate)
      const gradesRes = await db.collection('grades')
        .where({
          date: _.and([_.gte(startDateStr), _.lte(endDateStr)]),
          employeeId: _.in(employeeIds)
        })
        .get()
      const scoreMap = {}
      gradesRes.data.forEach(grade => {
        if (!scoreMap[grade.employeeId]) {
          scoreMap[grade.employeeId] = { totalScore: 0, count: 0 }
        }
        scoreMap[grade.employeeId].totalScore += grade.totalScore || 0
        scoreMap[grade.employeeId].count++
      })
      const rankings = employees.map(emp => {
        const scoreData = scoreMap[emp._id]
        let periodScore = 0
        let dataSource = '默认分'

        if (scoreData) {
          periodScore = Math.round((scoreData.totalScore / weekCount) * 100) / 100
          dataSource = '数据库'
        } else {
          periodScore = defaultScores[emp.position] || 0
        }

        return {
          id: emp._id,
          name: emp.name || emp.realName || emp.nickName || '',
          realName: emp.realName || emp.nickName || emp.name || '',
          position: emp.position,
          avatar: emp.avatar || '',
          weeklyScore: periodScore,
          rank: 0,
          rankChange: 0,
          dataSource: dataSource,
          isMe: this.data.currentUserId === emp._id
        }
      }).sort((a, b) => b.weeklyScore - a.weeklyScore)

      return rankings
    }
    return []
  },
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });
    switch (tab) {
      case 'ranking':
        this.loadRankingData();
        break;
      case 'product':
        this.loadTopProducts();
        break;
      case 'personal':
        this.loadPersonalProducts();
        break;
    }
  },
  changeFilter(e) {
    const period = e.currentTarget.dataset.period
    this.setData({
      filterPeriod: period
    })
    this.loadTeamProgress(period)
  },
  changeAverageFilter(e) {
    const period = e.currentTarget.dataset.period
    this.setData({
      averagePeriod: period
    })
    this.loadAverageScores(period)
  },
  changeRankingPeriod(e) {
    const period = e.currentTarget.dataset.period
    this.setData({
      rankingPeriod: period
    })
    this.loadRankingData()
  },
  toggleWeekQuery() {
    const weekQueryMode = !this.data.weekQueryMode;
    
    if (weekQueryMode) {
      const weeks = this.calculateWeeks();
      this.setData({
        weekQueryMode,
        weeks,
        selectedWeek: '',
        showWeekRanking: false
      });
    } else {
      this.setData({ 
        weekQueryMode,
        showWeekRanking: false 
      });
      this.loadRankingData();
    }
  },
  calculateWeeks() {
    const now = new Date();
    const quarter = Math.floor(now.getMonth() / 3);
    const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
    const endOfQuarter = new Date(now.getFullYear(), quarter * 3 + 3, 0);

    const weeks = [];
    const dayOfWeek = startOfQuarter.getDay();
    let current = new Date(startOfQuarter);
    if (dayOfWeek === 0) {
      current.setDate(current.getDate() - 6);
    } else if (dayOfWeek > 1) {
      current.setDate(current.getDate() - (dayOfWeek - 1));
    }

    current.setHours(0, 0, 0, 0);

    let quarterWeekNumber = 1;
    while (true) {
      const weekStart = new Date(current);
      const weekEnd = new Date(current);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      if (weekStart > endOfQuarter) {
        break;
      }

      weeks.push({
        label: `${quarterWeekNumber}周`,
        value: quarterWeekNumber,
        start: weekStart,
        end: weekEnd
      });

      current.setDate(current.getDate() + 7);
      quarterWeekNumber++;
    }
    return weeks;
  },
  async selectWeek(e) {
    const weekNumber = parseInt(e.currentTarget.dataset.week);
    const weekStart = new Date(e.currentTarget.dataset.start);
    const weekEnd = new Date(e.currentTarget.dataset.end);

    this.setData({ selectedWeek: weekNumber });
    const year = weekStart.getFullYear();
    const firstDayOfYear = new Date(year, 0, 1);
    const dayOfWeek = firstDayOfYear.getDay();
    let firstMonday = new Date(year, 0, 1);
    if (dayOfWeek === 0) {
      firstMonday.setDate(2);
    } else if (dayOfWeek <= 4) {
      firstMonday.setDate(1 - (dayOfWeek - 1));
    } else {
      firstMonday.setDate(1 + (8 - dayOfWeek));
    }

    const daysDiff = Math.floor((weekStart - firstMonday) / (1000 * 60 * 60 * 24));
    const fullYearWeekNumber = Math.ceil(daysDiff / 7) + 1;
    const allRankings = await this.loadWeekRanking(fullYearWeekNumber);
    if (allRankings && Array.isArray(allRankings)) {
      allRankings.forEach((item, index) => {
        item.rank = index + 1;
      });
    }

    this.setData({
      allRankings: allRankings || [],
      showWeekRanking: true,
      loading: false,
      skeletonShow: false
    });
  },
  viewEmployeeScoreDetail(e) {
    const { item } = e.currentTarget.dataset;
    let week = e.currentTarget.dataset.week;
    const userInfo = this.util.getUserInfo();
    const isEmployee = userInfo && userInfo.role === 0;
    const isSelf = item.id === userInfo._id || item.realName === userInfo.realName;

    if (isEmployee && !isSelf) {
      wx.showToast({
        title: '只能查看自己的周明细',
        icon: 'none',
        duration: 2000
      });
      return;
    }
    if (!week) {
      if (this.data.weekQueryMode && this.data.selectedWeek) {
        week = this.data.selectedWeek;
      } else if (this.data.rankingPeriod === 'week') {
        week = '本周';
      } else {
        wx.showToast({
          title: '请切换到周查询模式查看详情',
          icon: 'none'
        });
        return;
      }
    }
    wx.navigateTo({
      url: `/pages/employee-score-detail/index?employee=${encodeURIComponent(JSON.stringify(item))}&week=${week}`
    });
  },
  changePersonalPeriod(e) {
    const period = e.currentTarget.dataset.period;
    this.setData({
      personalPeriod: period
    });
    this.loadPersonalProducts();
  },
  async loadAverageScores(period = this.data.averagePeriod) {
    try {
      const db = wx.cloud.database()
      const _ = db.command
      const now = new Date()
      let startDate, endDate

      if (period === 'week') {
        const dayOfWeek = now.getDay()
        startDate = new Date(now)
        startDate.setDate(now.getDate() - dayOfWeek + 1)
        startDate.setHours(0, 0, 0, 0)

        endDate = new Date(startDate)
        endDate.setDate(startDate.getDate() + 6)
        endDate.setHours(23, 59, 59, 999)
      } else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      } else {
        const quarter = Math.floor(now.getMonth() / 3)
        startDate = new Date(now.getFullYear(), quarter * 3, 1)
        endDate = new Date(now.getFullYear(), (quarter + 1) * 3, 0)
      }
      const getWeekNumber = (date) => {
        const year = date.getFullYear()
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

        const daysDiff = Math.floor((date - firstMonday) / (1000 * 60 * 60 * 24))
        return Math.ceil(daysDiff / 7) + 1
      }

      const startWeek = getWeekNumber(startDate)
      const endWeek = getWeekNumber(endDate)
      const performanceRes = await db.collection('performance_records')
        .where({
          week_number: _.and([_.gte(startWeek), _.lte(endWeek)])
        })
        .get()

      if (performanceRes.data.length === 0) {
        this.setData({
          averageScore: 0,
          averageScores: { operation: 0, business: 0, management: 0 },
          loading: false,
          skeletonShow: false
        })
        return
      }
      const totalScore = performanceRes.data.reduce((sum, record) => sum + (record.total_score || 0), 0)
      const avgTotal = (totalScore / performanceRes.data.length).toFixed(2)

      const avgOperation = performanceRes.data.reduce((sum, record) => sum + (record.operation_score || 0), 0) / performanceRes.data.length
      const avgBusiness = performanceRes.data.reduce((sum, record) => sum + (record.business_score || 0), 0) / performanceRes.data.length
      const avgManagement = performanceRes.data.reduce((sum, record) => sum + (record.management_score || 0), 0) / performanceRes.data.length

      this.setData({
        averageScore: avgTotal,
        averageScores: {
          operation: avgOperation.toFixed(2),
          business: avgBusiness.toFixed(2),
          management: avgManagement.toFixed(2)
        },
        loading: false,
        skeletonShow: false
      })
    } catch (err) {
      this.setData({
        averageScore: 0,
        averageScores: { operation: 0, business: 0, management: 0 },
        loading: false,
        skeletonShow: false
      })
    }
  },
  async loadTopProducts() {
    try {
      const now = new Date();
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - dayOfWeek + 1);
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);
      const products = [
        { name: '企微添客', icon: '💬', field: 'addCustomer' },
        { name: '三方绑卡', icon: '💳', field: 'bindCard' },
        { name: '兴农通', icon: '🌾', field: 'xingnongtong' },
        { name: '升金有余', icon: '📈', field: 'upgrade' },
        { name: '闭环信用卡', icon: '💎', field: 'creditCard' },
        { name: '柜台债', icon: '🏦', field: 'counterBond' },
        { name: '法人理财', icon: '💰', field: 'legalFinance' },
        { name: '个人养老金', icon: '👴', field: 'pension' },
        { name: '有效商户', icon: '🏪', field: 'merchant' },
        { name: '社保卡', icon: '🆔', field: 'socialCard' },
        { name: '理财', icon: '📊', field: 'finance' },
        { name: '保险', icon: '🛡️', field: 'insurance' },
        { name: '信用贷款', icon: '💵', field: 'creditLoan' },
        { name: '对公开户', icon: '🏢', field: 'corporateAccount' },
        { name: '普惠拓户', icon: '📋', field: 'puhuiExpand' }
      ];

      const db = wx.cloud.database();
      const usersRes = await db.collection('users').where({ role: 0 }).get();
      const uniqueUsers = deduplicateUsers(usersRes.data);
      const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName));
      const employeeIds = employees.map(emp => emp._id);
      const topProducts = await Promise.all(products.map(async (product) => {
        const reportRes = await db.collection('reports')
          .where({
            userId: _.in(employeeIds),
            createTime: _.gte(startOfWeek.getTime()).and(_.lte(endOfWeek.getTime()))
          })
          .get();
        
        const countMap = {};
        reportRes.data.forEach(report => {
          const user = employees.find(u => u._id === report.userId);
          if (user && user.realName) {
            const value = report[product.field] || 0;
            if (!countMap[user.realName]) {
              countMap[user.realName] = 0;
            }
            countMap[user.realName] += value;
          }
        });
        
        let topEmployee = '';
        let maxCount = 0;
        Object.entries(countMap).forEach(([name, count]) => {
          if (count > maxCount) {
            maxCount = count;
            topEmployee = name;
          }
        });
        
        return {
          ...product,
          topEmployee,
          count: maxCount
        };
      }));
      
      this.setData({ topProducts });
    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 3000
      });
    }
  },
  async loadPersonalProducts() {
    try {
      const db = wx.cloud.database();
      const _ = db.command;
      const now = new Date();
      let startDate, endDate;

      if (this.data.personalPeriod === 'week') {
        const dayOfWeek = now.getDay();
        startDate = new Date(now);
        startDate.setDate(now.getDate() - dayOfWeek + 1);
        startDate.setHours(0, 0, 0, 0);
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
      } else if (this.data.personalPeriod === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1); 
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
      } else {
        const quarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(now.getFullYear(), quarter * 3, 1);    
        endDate = new Date(now.getFullYear(), quarter * 3 + 3, 0);  
        endDate.setHours(23, 59, 59, 999);
      }
      const reportsRes = await db.collection('reports')
        .where({
          userId: this.data.currentUserId,
          createTime: _.gte(startDate.getTime()).and(_.lte(endDate.getTime()))
        })
        .get();
      const periodMultiplier = {
        'week': 1,
        'month': 4,
        'quarter': 12
      };
      const multiplier = periodMultiplier[this.data.personalPeriod] || 1;
      const positionProductMap = {
        '客服经理': [
          { name: '企微添客', target: 5, unit: '个' },
          { name: '三方绑卡', target: 30, unit: '个' },
          { name: '兴农通', target: 5, unit: '个' },
          { name: '升金有余', target: 5, unit: '个' },
          { name: '闭环信用卡', target: 1, unit: '张' }
        ],
        '大堂经理': [
          { name: '企微添客', target: 10, unit: '个' },
          { name: '三方绑卡', target: 50, unit: '个' },
          { name: '兴农通', target: 10, unit: '个' },
          { name: '升金有余', target: 10, unit: '个' },
          { name: '个人养老金', target: 5, unit: '个' },
          { name: '有效商户', target: 1, unit: '户' },
          { name: '闭环信用卡', target: 1, unit: '张' },
          { name: '社保卡', target: 1, unit: '张' }
        ],
        '个人客户经理': [
          { name: '企微添客', target: 5, unit: '户' },
          { name: '闭环信用卡', target: 2, unit: '张' },
          { name: '个人理财', target: 100, unit: '万元' },
          { name: '保险', target: 1, unit: '万元' },
          { name: '信用贷款', target: 1, unit: '万元' }
        ], // 注：朱勇衡已配置为特殊用户，此配置仅适用于卜晶晶
        '普惠客户经理': [
          { name: '企微添客', target: 5, unit: '户' },
          { name: '对公开户', target: 2, unit: '户' },
          { name: '有效商户', target: 1, unit: '户' },
          { name: '闭环信用卡', target: 2, unit: '张' },
          { name: '普惠拓户', target: 1, unit: '户' }
        ]
      };
      const currentPosition = this.data.currentUserPosition;
      const currentUserName = this.data.currentUserName;
      let products = positionProductMap[currentPosition] || positionProductMap['客服经理'];
      if (currentUserName === '顾巧云') {
        products = [
          { name: '闭环信用卡', target: 1, unit: '张' },
          { name: '柜台债', target: 2, unit: '个' },
          { name: '法人理财', target: 1, unit: '万元' }
        ];
      }
      if (currentUserName === '朱勇衡') {
        products = [
          { name: '企微添客', target: 5, unit: '个', score: 10 },
          { name: '有效商户', target: 1, unit: '户', score: 10 },
          { name: '闭环信用卡', target: 1, unit: '张', score: 10 },
          { name: '升金有余', target: 5, unit: '个', score: 10 },
          { name: '兴农通', target: 1, unit: '个', score: 10 }
        ];
      }
      const personalProducts = products.map(product => {
        let completed = 0;
        
        reportsRes.data.forEach(report => {
          let fieldName = '';
          switch (product.name) {
            case '企微添客': fieldName = 'addCustomer'; break;
            case '三方绑卡': fieldName = 'bindCard'; break;
            case '兴农通': fieldName = 'xingnongtong'; break;
            case '升金有余': fieldName = 'upgrade'; break;
            case '闭环信用卡': fieldName = 'creditCard'; break;
            case '对公开户': fieldName = 'corporateAccount'; break;
            case '普惠拓户': fieldName = 'puhuiExpand'; break;
            case '个人理财': fieldName = 'finance'; break;
            case '信用贷款': fieldName = 'creditLoan'; break;
            case '柜台债': fieldName = 'counterBond'; break;
            case '法人理财': fieldName = 'legalFinance'; break;
            case '个人养老金': fieldName = 'pension'; break;
            case '有效商户': fieldName = 'validMerchant'; break;
            case '社保卡': fieldName = 'socialCard'; break;
            case '保险': fieldName = 'insurance'; break;
            default: fieldName = '';
          }
          
          if (fieldName) {
            completed += report[fieldName] || 0;
          }
        });
        const target = product.target * multiplier;
        const progress = Math.min((completed / target) * 100, 100);
        const score = product.score ? Math.min((completed / target) * product.score, product.score) : 0;
        
        return {
          name: product.name,
          completed: completed,
          target: target,
          unit: product.unit,
          progress: Math.round(progress),
          score: Math.round(score * 100) / 100,
          maxScore: product.score || 0
        };
      });

      this.setData({ personalProducts });
    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 3000
      });
    }
  },
  async loadTeamProgress(period = 'week') {
    try {
      const db = wx.cloud.database()
      const _ = db.command
      const now = new Date()
      let startDate, endDate

      if (period === 'week') {
        const dayOfWeek = now.getDay()
        startDate = new Date(now)
        startDate.setDate(now.getDate() - dayOfWeek + 1)
        startDate.setHours(0, 0, 0, 0)

        endDate = new Date(startDate)
        endDate.setDate(startDate.getDate() + 6)
        endDate.setHours(23, 59, 59, 999)
      } else if (period === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)  
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      } else {
        const quarter = Math.floor(now.getMonth() / 3)
        startDate = new Date(now.getFullYear(), quarter * 3, 1)
        endDate = new Date(now.getFullYear(), (quarter + 1) * 3, 0)
      }
      const getWeekNumber = (date) => {
        const year = date.getFullYear()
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

        const daysDiff = Math.floor((date - firstMonday) / (1000 * 60 * 60 * 24))
        return Math.ceil(daysDiff / 7) + 1
      }

      const startWeek = getWeekNumber(startDate)
      const endWeek = getWeekNumber(endDate)
      const performanceRes = await db.collection('performance_records')
        .where({
          week_number: _.and([_.gte(startWeek), _.lte(endWeek)])
        })
        .get()

    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 3000
      })
    }
  }
})