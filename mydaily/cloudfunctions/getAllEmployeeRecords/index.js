
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取所有员工的填报数据
 * 管理员可以查看和修改所有员工的数据
 */
exports.main = async (event, context) => {
  const { date, openid } = event
  const wxContext = cloud.getWXContext()
  const adminOpenid = wxContext.OPENID

  try {
    const adminRes = await db.collection('users').where({
      openid: adminOpenid,
      role: 1
    }).get()

    if (adminRes.data.length === 0) {
      return {
        code: -1,
        message: '无权操作，仅管理员可访问'
      }
    }
    let query = db.collection('daily_records')

    if (date) {
      const startDate = new Date(date)
      startDate.setHours(0, 0, 0, 0)
      const endDate = new Date(date)
      endDate.setHours(23, 59, 59, 999)

      query = query.where({
        date: _.gte(startDate).and(_.lte(endDate)
      })
    } else {
      const today = new Date()
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0)
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999)

      query = query.where({
        date: _.gte(startOfDay).and(_.lte(endOfDay)
      })
    }
    if (openid) {
      query = query.where({
        _openid: openid
      })
    }
    const res = await query
      .orderBy('date', 'desc')
      .get()
    const usersRes = await db.collection('users')
      .where({
        is_active: true
      })
      .field({
        _id: true,
        openid: true,
        realName: true,
        position: true
      })
      .get()
    const userMap = {}
    usersRes.data.forEach(user => {
      userMap[user._id] = user
    })
    const records = res.data.map(record => {
      const user = userMap[record._openid] || {}
      return {
        ...record,
        user_name: user.realName || '未知',
        user_position: user.position || '未设置',
        user_openid: user.openid || ''
      }
    })

    return {
      code: 0,
      message: '获取成功',
      data: records
    }
  } catch (err) {
    return {
      code: -1,
      message: '获取失败',
      error: err
    }
  }
}
