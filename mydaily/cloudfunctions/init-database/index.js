const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const adminEmployees = [
      { realName: '葛亮', position: '网点主任', role: 1 },
      { realName: '杨帆', position: '网点店长', role: 1 },
      { realName: '潘敏', position: '运营主管', role: 1 },
      { realName: '韩宇', position: '运营主管', role: 1 }
    ]

    const existingAdmins = await db.collection('users')
      .where({
        role: 1,
        realName: db.command.in(adminEmployees.map(e => e.realName))
      })
      .get()

    const existingNames = existingAdmins.data.map(u => u.realName)
    const missingAdmins = adminEmployees.filter(e => !existingNames.includes(e.realName))
    const results = []
    
    for (const admin of missingAdmins) {
      const result = await db.collection('users').add({
        data: {
          ...admin,
          nickName: '',
          avatar: '',
          isTeamMember: true,
          createTime: new Date().getTime(),
          updateTime: new Date().getTime()
        }
      })
      results.push({
        realName: admin.realName,
        success: true,
        _id: result._id
      })
    }

    return {
      code: 0,
      message: '初始化完成',
      data: {
        totalAdmins: adminEmployees.length,
        existingCount: existingNames.length,
        addedCount: results.length,
        addedAdmins: results,
        summary: {
          database: `数据库中原有 ${existingNames.length} 个管理员`,
          added: `新添加 ${results.length} 个管理员`,
          total: `总共 ${existingNames.length + results.length} 个管理员`
        }
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '初始化失败',
      error: err.message
    }
  }
}
