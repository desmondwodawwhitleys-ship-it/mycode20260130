
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

/**
 * 更新管理者的 role 值为 1（管理员）
 * 运行一次即可，确保数据库中的管理者 role 值正确
 */
exports.main = async (event, context) => {
  const managers = ['葛亮', '杨帆', '潘敏', '韩宇']
  const results = []

  try {
    for (const name of managers) {
      const queryRes = await db.collection('users')
        .where({ realName: name })
        .get()

      if (queryRes.data.length === 0) {
        results.push({ name, success: false, message: '未找到该用户' })
        continue
      }

      const user = queryRes.data[0]
      const updateRes = await db.collection('users')
        .doc(user._id)
        .update({
          data: {
            role: 1
          }
        })

      results.push({
        name,
        success: true,
        _id: user._id,
        oldRole: user.role,
        newRole: 1,
        message: '更新成功'
      })
    }

    return {
      code: 0,
      message: '管理者角色更新完成',
      data: results
    }
  } catch (err) {
    return {
      code: -1,
      message: '更新失败',
      error: err
    }
  }
}
