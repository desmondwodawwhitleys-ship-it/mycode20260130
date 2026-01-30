
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const employees = [
      { realName: '刘风雨', position: '客服经理', role: 0 },
      { realName: '岳雨倩', position: '客服经理', role: 0 },
      { realName: '顾巧云', position: '客服经理', role: 0 },
      { realName: '苏若彤', position: '客服经理', role: 0 },
      { realName: '赵琪', position: '大堂经理', role: 0 },
      { realName: '岳玉翔', position: '大堂经理', role: 0 },
      { realName: '郭春雨', position: '大堂经理', role: 0 },
      { realName: '卜晶晶', position: '个人客户经理', role: 0 },
      { realName: '朱勇衡', position: '个人客户经理', role: 0 },
      { realName: '陈馨雯', position: '普惠客户经理', role: 0 },
      { realName: '钟家建', position: '普惠客户经理', role: 0 }
    ]
    const existingUsers = await db.collection('users')
      .where({
        role: 0,
        realName: db.command.in(employees.map(e => e.realName)
      })
      .get()

    const existingNames = existingUsers.data.map(u => u.realName)
    const missingEmployees = employees.filter(e => !existingNames.includes(e.realName)
    const results = []
    for (const emp of missingEmployees) {
      const result = await db.collection('users').add({
        data: {
          ...emp,
          nickName: '',
          avatar: '',
          isTeamMember: true,
          createTime: new Date().getTime(),
          updateTime: new Date().getTime()
        }
      })
      results.push({
        realName: emp.realName,
        success: true,
        _id: result._id
      })
    }

    return {
      code: 0,
      message: '初始化完成',
      data: {
        totalEmployees: employees.length,
        existingCount: existingNames.length,
        addedCount: results.length,
        addedEmployees: results,
        summary: {
          database: `数据库中原有 ${existingNames.length} 个员工`,
          added: `新添加 ${results.length} 个员工`,
          total: `总共 ${existingNames.length + results.length} 个员工`
        }
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '初始化失败',
      error: err
    }
  }
}
