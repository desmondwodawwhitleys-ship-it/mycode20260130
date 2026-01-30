
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取排名数据
 * 仅返回员工数据，管理者的得分基于其给员工的平均分
 */
exports.main = async (event, context) => {
  const { weekNumber, position } = event
  const WHITELIST_EMPLOYEES = {
    '刘风雨': '客服经理',
    '岳雨倩': '客服经理',
    '顾巧云': '客服经理',
    '苏若彤': '客服经理',
    '赵琪': '大堂经理',
    '岳玉翔': '大堂经理',
    '郭春雨': '大堂经理',
    '卜晶晶': '个人客户经理',
    '朱勇衡': '个人客户经理',
    '陈馨雯': '普惠客户经理',
    '钟家建': '普惠客户经理'
  }

  try {
    const defaultScores = {
      '客服经理': 70,
      '大堂经理': 60,
      '个人客户经理': 50,
      '普惠客户经理': 50
    }
    const employeeList = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
      realName: name,
      position: WHITELIST_EMPLOYEES[name],
      role: 0,
      _id: `emp_${name}`
    })))
    const dbUsersRes = await db.collection('users')
      .where({
        realName: _.in(Object.keys(WHITELIST_EMPLOYEES)
      })
      .get()
    const dbUserMap = new Map()
    dbUsersRes.data.forEach(user => {
      if (user.realName) {
        dbUserMap.set(user.realName, user)
      }
    })
    const uniqueUsers = employeeList.map(emp => {
      const dbUser = dbUserMap.get(emp.realName)
      return {
        ...emp,
        _id: dbUser ? dbUser._id : emp._id
      }
    })
    const validUserIds = uniqueUsers
      .filter(u => !u._id.startsWith('emp_'))
      .map(u => u._id)
    let records = await db.collection('performance_records')
      .where({
        week_number: weekNumber,
        user_id: _.in(validUserIds)
      })
      .get()
    if (records.data.length === 0) {
      const lastWeek = weekNumber - 1
      records = await db.collection('performance_records')
        .where({
          week_number: lastWeek,
          user_id: _.in(validUserIds)
        })
        .get()
    }
    const scoreMap = {}
    records.data.forEach(record => {
      scoreMap[record.user_id] = record.total_score
    })
    const positionGroups = {}
    const positions = ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理']

    for (const pos of positions) {
      const positionEmployees = uniqueUsers.filter(user => user.position === pos)
      positionGroups[pos] = positionEmployees.map(user => ({
        user: [user],
        total_score: scoreMap[user._id] || (defaultScores[pos] || 0),
        rank: 0
      })).sort((a, b) => b.total_score - a.total_score)
      positionGroups[pos].forEach((item, index) => {
        item.rank = index + 1
      })
    }

    return {
      code: 0,
      message: '获取成功',
      data: {
        positionGroups
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '获取失败',
      error: err
    }
  }
}
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
