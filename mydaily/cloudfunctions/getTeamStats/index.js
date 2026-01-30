
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取团队完成情况统计
 * 统计各经营发展指标的团队整体完成情况
 */
exports.main = async (event, context) => {
  const { startDate, endDate, period = 'quarter', weekCount } = event

  try {
    const usersRes = await db.collection('users').where({
      is_active: true
    }).get()
    const users = usersRes.data
    const dailyRes = await db.collection('daily_records')
      .where({
        date: _.gte(startDate).and(_.lte(endDate)
      })
      .get()
    const kpiRes = await db.collection('kpi_items').where({
      category: 'business',
      is_active: true
    }).get()

    const kpiItems = kpiRes.data
    const stats = {}
    const userCount = users.length

    for (const kpi of kpiItems) {
      let target = 0
      if (period === 'week') {
        target = (kpi.target_value || 0) * userCount
      } else if (period === 'month') {
        target = (kpi.target_value || 0) * 4 * userCount
      } else {
        target = (kpi.quarter_target || 0) * userCount
      }

      stats[kpi.code] = {
        name: kpi.name,
        period_target: target,
        quarter_target: kpi.quarter_target || 0,
        completed: 0,
        rate: 0,
        unit: kpi.unit
      }
    }
    for (const record of dailyRes.data) {
      if (record.business_data) {
        for (const code in record.business_data) {
          if (stats[code]) {
            stats[code].completed += record.business_data[code] || 0
          }
        }
      }
    }
    for (const code in stats) {
      const item = stats[code]
      if (item.period_target > 0) {
        item.rate = (item.completed / item.period_target * 100).toFixed(2)
      }
    }

    return {
      code: 0,
      message: '获取成功',
      data: stats
    }
  } catch (err) {
    return {
      code: -1,
      message: '获取失败',
      error: err
    }
  }
}
