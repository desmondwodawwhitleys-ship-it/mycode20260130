/**
 * 云函数调用封装
 */

/**
 * 调用云函数
 * @param {String} name - 云函数名称
 * @param {Object} data - 传递的数据
 * @returns {Promise}
 */
const callCloud = (name, data = {}) => {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data,
      success: (res) => {
        if (res.result.code === 0) {
          resolve(res.result.data)
        } else {
          wx.showToast({
            title: res.result.message || '操作失败',
            icon: 'none'
          })
          reject(res.result)
        }
      },
      fail: (err) => {
        wx.showToast({
          title: '网络请求失败',
          icon: 'none'
        })
        reject(err)
      }
    })
  })
}

/**
 * 用户登录
 */
const login = (userInfo) => {
  return callCloud('login', { userInfo })
}

/**
 * 提交业绩
 */
const submitPerformance = (data) => {
  return callCloud('submitPerformance', data)
}

/**
 * 获取业绩数据
 */
const getPerformance = (data) => {
  return callCloud('getPerformance', data)
}

/**
 * 计算得分
 */
const calculateScore = (data) => {
  return callCloud('calculateScore', data)
}

/**
 * 获取排名
 */
const getRanking = (data) => {
  return callCloud('getRanking', data)
}

/**
 * 管理待办
 */
const manageTodo = (action, todoData) => {
  return callCloud('manageTodo', { action, todoData })
}

/**
 * 获取待办列表
 */
const getTodos = (data) => {
  return callCloud('getTodos', data)
}

/**
 * 管理员打分
 */
const adminScore = (data) => {
  return callCloud('adminScore', data)
}

/**
 * 获取团队统计
 */
const getTeamStats = (data) => {
  return callCloud('getTeamStats', data)
}

module.exports = {
  callCloud,
  login,
  submitPerformance,
  getPerformance,
  calculateScore,
  getRanking,
  manageTodo,
  getTodos,
  adminScore,
  getTeamStats
}
