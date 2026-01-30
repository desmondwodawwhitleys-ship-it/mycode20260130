
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 同步数据库中的用户数据和白名单
 * 确保只有白名单中的员工（role=0）参与排名
 */
exports.main = async (event, context) => {
  const EMPLOYEES = [
    { name: '刘风雨', position: '客服经理', role: 0 },
    { name: '岳雨倩', position: '客服经理', role: 0 },
    { name: '顾巧云', position: '客服经理', role: 0 },
    { name: '苏若彤', position: '客服经理', role: 0 },
    { name: '赵琪', position: '大堂经理', role: 0 },
    { name: '岳玉翔', position: '大堂经理', role: 0 },
    { name: '郭春雨', position: '大堂经理', role: 0 },
    { name: '卜晶晶', position: '个人客户经理', role: 0 },
    { name: '朱勇衡', position: '个人客户经理', role: 0 },
    { name: '陈馨雯', position: '普惠客户经理', role: 0 },
    { name: '钟家建', position: '普惠客户经理', role: 0 }
  ]
  const MANAGERS = [
    '葛亮', '杨帆', '潘敏', '韩宇'
  ]

  try {
    const res = await db.collection('users').where({ role: 0 }).get()
    const dbUsers = res.data)
    const extraUsers = dbUsers.filter(dbUser => {
      const realName = dbUser.realName || dbUser.name
      const isNotInWhitelist = !EMPLOYEES.some(emp => emp.name === realName)
      return isNotInWhitelist
    }))
    const updateResults = []
    for (const user of extraUsers) {
      try {
        await db.collection('users').doc(user._id).update({
          data: {
            role: 2,
            position: '访客',
            update_time: new Date()
          }
        })
        updateResults.push({
          name: user.realName || user.name,
          oldRole: 0,
          newRole: 2,
          success: true
        })
      } catch (err) {
        updateResults.push({
          name: user.realName || user.name,
          success: false,
          error: err.message
        })
      }
    }

    return {
      code: 0,
      message: '同步完成',
      data: {
        totalRole0: dbUsers.length,
        whitelistCount: EMPLOYEES.length,
        extraCount: extraUsers.length,
        extraUsers: extraUsers.map(u => ({
          name: u.realName || u.name,
          _id: u._id
        }),
        updates: updateResults,
        finalStats: {
          expectedEmployees: EMPLOYEES.length,
          employees: EMPLOYEES.map(e => ({ name: e.name, position: e.position }),
          managers: MANAGERS
        }
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '同步失败',
      error: err
    }
  }
}
