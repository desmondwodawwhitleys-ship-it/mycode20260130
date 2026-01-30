
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取用户业绩数据
 */
exports.main = async (event, context) => {
  const { userId, weekNumber, startDate, endDate } = event

  try {
    const userRes = await db.collection('users').doc(userId).get()
    const user = userRes.data
    const weekRes = await db.collection('performance_records').where({
      user_id: userId,
      week_number: weekNumber
    }).get()
    const dailyQuery = { user_id: userId }
    if (startDate && endDate) {
      dailyQuery.date = _.gte(startDate).and(_.lte(endDate)
    }

    const dailyRes = await db.collection('daily_records')
      .where(dailyQuery)
      .orderBy('date', 'desc')
      .get()
    const kpiRes = await db.collection('kpi_items').where({
      position: user.position,
      is_active: true
    }).get()

    return {
      code: 0,
      message: '获取成功',
      data: {
        user: user,
        weekRecord: weekRes.data.length > 0 ? weekRes.data[0] : null,
        dailyRecords: dailyRes.data,
        kpiItems: kpiRes.data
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
