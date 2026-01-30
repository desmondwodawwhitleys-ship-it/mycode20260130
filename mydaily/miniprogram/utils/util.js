/**
 * 获取当前周的编号
 * @param {Date} date - 日期对象
 * @returns {String} 周编号，格式如：202602
 */
const getWeekNumber = (date = new Date()) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7)
  return `${d.getUTCFullYear()}${String(weekNo).padStart(2, '0')}`
}

/**
 * 获取每日计划（使用缓存优化）
 * @param {String} storageKey - 存储键名
 * @returns {Array} 计划数组
 */
const getDailyPlans = (storageKey) => {
  return wx.getStorageSync(storageKey) || []
}

/**
 * 保存每日计划
 * @param {String} storageKey - 存储键名
 * @param {Array} plans - 计划数组
 */
const saveDailyPlans = (storageKey, plans) => {
  wx.setStorageSync(storageKey, plans)
}

/**
 * 获取指定日期的计划（使用 Map 优化查找）
 * @param {Array} plans - 所有计划
 * @param {String} date - 日期字符串
 * @returns {Array} 指定日期的计划
 */
const getPlansForDate = (plans, date) => {
  // 使用 filter 而不是循环，保持简洁
  return plans.filter(plan => plan.date === date)
}

/**
 * 更新指定日期的计划
 * @param {String} storageKey - 存储键名
 * @param {String} date - 日期
 * @param {Array} datePlans - 该日期的所有计划
 * @returns {Boolean} 是否更新成功
 */
const updateDatePlans = (storageKey, date, datePlans) => {
  try {
    const allPlans = getDailyPlans(storageKey)
    // 移除当天旧计划
    const filteredPlans = allPlans.filter(p => p.date !== date)
    // 添加新计划
    const updatedPlans = [...filteredPlans, ...datePlans]
    saveDailyPlans(storageKey, updatedPlans)
    return true
  } catch (err) {
    return false
  }
}

/**
 * 获取本周的开始日期（周一）和结束日期（周日）
 * @param {Date} date - 日期对象
 * @returns {Object} { startDate: Date, endDate: Date }
 */
const getWeekRange = (date = new Date()) => {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)

  const startDate = new Date(d.setDate(diff))
  startDate.setHours(0, 0, 0, 0)

  const endDate = new Date(d.setDate(diff + 6))
  endDate.setHours(23, 59, 59, 999)

  return { startDate, endDate }
}

/**
 * 格式化日期
 * @param {Date} date - 日期对象
 * @param {String} format - 格式字符串，如：'YYYY-MM-DD'
 * @returns {String} 格式化后的日期字符串
 */
const formatDate = (date, format = 'YYYY-MM-DD') => {
  const d = new Date(date)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')

  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
}

/**
 * 获取本周的日期数组
 * @param {Date} date - 日期对象
 * @returns {Array} 日期数组
 */
const getWeekDays = (date = new Date()) => {
  const { startDate } = getWeekRange(date)
  const days = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate)
    d.setDate(d.getDate() + i)
    days.push(formatDate(d))
  }

  return days
}

/**
 * 检查日期是否是今天
 * @param {Date} date - 日期对象
 * @returns {Boolean}
 */
const isToday = (date) => {
  const d = new Date(date)
  const today = new Date()
  return d.getDate() === today.getDate() &&
         d.getMonth() === today.getMonth() &&
         d.getFullYear() === today.getFullYear()
}

/**
 * 检查日期是否是本周
 * @param {Date} date - 日期对象
 * @returns {Boolean}
 */
const isThisWeek = (date) => {
  const d = new Date(date)
  const { startDate, endDate } = getWeekRange()
  return d >= startDate && d <= endDate
}

/**
 * 获取排名变化图标
 * @param {Number} currentRank - 当前排名
 * @param {Number} lastRank - 上次排名
 * @returns {String} 排名变化图标
 */
const getRankChangeIcon = (currentRank, lastRank) => {
  if (!lastRank) return '-'
  if (currentRank < lastRank) return '↑'
  if (currentRank > lastRank) return '↓'
  return '-'
}

/**
 * 获取排名变化颜色
 * @param {Number} currentRank - 当前排名
 * @param {Number} lastRank - 上次排名
 * @returns {String} 排名变化颜色
 */
const getRankChangeColor = (currentRank, lastRank) => {
  if (!lastRank) return '#999'
  if (currentRank < lastRank) return '#52c41a'
  if (currentRank > lastRank) return '#ff4d4f'
  return '#999'
}

/**
 * 显示加载提示
 */
const showLoading = (title = '加载中...') => {
  wx.showLoading({
    title,
    mask: true
  })
}

/**
 * 隐藏加载提示
 */
const hideLoading = () => {
  wx.hideLoading()
}

/**
 * 显示成功提示
 */
const showSuccess = (title = '操作成功') => {
  wx.showToast({
    title,
    icon: 'success',
    duration: 2000
  })
}

/**
 * 显示失败提示
 */
const showError = (title = '操作失败') => {
  wx.showToast({
    title,
    icon: 'none',
    duration: 2000
  })
}

/**
 * 显示确认对话框
 */
const showModal = (content, title = '提示') => {
  return new Promise((resolve) => {
    wx.showModal({
      title,
      content,
      success: (res) => {
        resolve(res.confirm)
      },
      fail: () => {
        resolve(false)
      }
    })
  })
}

/**
 * 保存用户信息到本地存储
 */
const saveUserInfo = (userInfo) => {
  wx.setStorageSync('userInfo', userInfo)
}

/**
 * 获取用户信息
 */
const getUserInfo = () => {
  return wx.getStorageSync('userInfo') || null
}

/**
 * 清除用户信息
 * 保留 openid/_openid，清除业务信息（role、realName、position等）
 */
const clearUserInfo = () => {
  const userInfo = wx.getStorageSync('userInfo')
  if (userInfo) {
    const clearedInfo = {
      _openid: userInfo._openid,
      openid: userInfo.openid,
      _id: userInfo._id,
      avatar: userInfo.avatar,
      name: userInfo.name,
      nickName: userInfo.nickName
    }
    wx.setStorageSync('userInfo', clearedInfo)
  } else {
    wx.removeStorageSync('userInfo')
  }
}

/**
 * 清除密码验证状态
 * 每次打开小程序都需要重新验证密码
 */
const clearPasswordVerified = () => {
  const userInfo = wx.getStorageSync('userInfo')
  if (userInfo) {
    userInfo.passwordVerified = false
    wx.setStorageSync('userInfo', userInfo)
  }
}

/**
 * 设置密码验证状态
 */
const setPasswordVerified = () => {
  const userInfo = wx.getStorageSync('userInfo')
  if (userInfo) {
    userInfo.passwordVerified = true
    wx.setStorageSync('userInfo', userInfo)
  }
}

/**
 * 检查是否已验证密码
 */
const isPasswordVerified = () => {
  const userInfo = wx.getStorageSync('userInfo')
  return userInfo && userInfo.passwordVerified === true
}

module.exports = {
  getWeekNumber,
  getWeekRange,
  formatDate,
  getWeekDays,
  isToday,
  isThisWeek,
  getRankChangeIcon,
  getRankChangeColor,
  showLoading,
  hideLoading,
  showSuccess,
  showError,
  showModal,
  saveUserInfo,
  getUserInfo,
  clearUserInfo,
  clearPasswordVerified,
  setPasswordVerified,
  isPasswordVerified,
  getDailyPlans,
  saveDailyPlans,
  getPlansForDate,
  updateDatePlans
}
