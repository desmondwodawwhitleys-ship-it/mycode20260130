const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取团队产品进度云函数
 * 按产品汇总完成情况并计算进度
 */
exports.main = async (event, context) => {
  const { timeRange, startDate, endDate } = event

  try {
    // 计算时间范围
    let startTimestamp, endTimestamp
    const now = new Date()

    if (startDate && endDate) {
      // 自定义时间范围
      startTimestamp = new Date(startDate).getTime()
      endTimestamp = new Date(endDate).setHours(23, 59, 59, 999)
    } else if (timeRange === 'week') {
      // 本周
      const dayOfWeek = now.getDay()
      const startOfWeek = new Date(now)
      let daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      startOfWeek.setDate(now.getDate() - daysToMonday)
      startOfWeek.setHours(0, 0, 0, 0)
      startTimestamp = startOfWeek.getTime()

      const endOfWeek = new Date(startOfWeek)
      endOfWeek.setDate(startOfWeek.getDate() + 6)
      endOfWeek.setHours(23, 59, 59, 999)
      endTimestamp = endOfWeek.getTime()
    } else if (timeRange === 'month') {
      // 本月
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      startOfMonth.setHours(0, 0, 0, 0)
      startTimestamp = startOfMonth.getTime()

      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      endOfMonth.setHours(23, 59, 59, 999)
      endTimestamp = endOfMonth.getTime()
    } else if (timeRange === 'quarter') {
      // 本季度
      const quarter = Math.floor(now.getMonth() / 3)
      const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1)
      startOfQuarter.setHours(0, 0, 0, 0)
      startTimestamp = startOfQuarter.getTime()

      const endOfQuarter = new Date(now.getFullYear(), quarter * 3 + 3, 0)
      endOfQuarter.setHours(23, 59, 59, 999)
      endTimestamp = endOfQuarter.getTime()
    } else {
      // 默认为本周
      const dayOfWeek = now.getDay()
      const startOfWeek = new Date(now)
      let daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
      startOfWeek.setDate(now.getDate() - daysToMonday)
      startOfWeek.setHours(0, 0, 0, 0)
      startTimestamp = startOfWeek.getTime()

      const endOfWeek = new Date(startOfWeek)
      endOfWeek.setDate(startOfWeek.getDate() + 6)
      endOfWeek.setHours(23, 59, 59, 999)
      endTimestamp = endOfWeek.getTime()
    }

    // 1. 获取所有员工
    const usersRes = await db.collection('users')
      .where({ role: 0 })
      .get()

    const employees = usersRes.data

    // 2. 获取所有任务配置
    const taskConfigRes = await db.collection('task_config')
      .where({ is_active: true })
      .get()

    const tasks = taskConfigRes.data

    // 3. 获取时间范围内的每日记录
    const dailyRecordsRes = await db.collection('daily_records')
      .where({
        create_time: _.gte(startTimestamp).and(_.lte(endTimestamp))
      })
      .get()

    const dailyRecords = dailyRecordsRes.data

    // 4. 按产品汇总
    const productStats = new Map()

    // 初始化所有产品的统计
    tasks.forEach(task => {
      const key = task.product_code
      if (!productStats.has(key)) {
        productStats.set(key, {
          product_code: task.product_code,
          product_name: task.product_name,
          unit: '', // 稍后从 product_library 获取
          target: 0,
          completed: 0,
          employees: new Map() // 记录每个员工的完成情况
        })
      }

      // 汇总目标（只统计员工级配置或员工没有个性化配置时的岗位级配置）
      let shouldCount = false
      if (task.config_level === 'employee') {
        shouldCount = true
      } else if (task.config_level === 'position') {
        // 检查该员工是否有个性化配置
        const employeeTask = tasks.find(t =>
          t.product_code === task.product_code &&
          t.config_level === 'employee'
        )
        if (!employeeTask) {
          shouldCount = true
        }
      }

      if (shouldCount) {
        const target = task.target_value || 0
        const stat = productStats.get(key)
        stat.target += target
      }
    })

    // 汇总完成数量
    dailyRecords.forEach(record => {
      if (!record.business_data) return

      Object.keys(record.business_data).forEach(productCode => {
        if (productStats.has(productCode)) {
          const stat = productStats.get(productCode)
          const value = record.business_data[productCode] || 0
          stat.completed += value

          // 记录员工完成情况
          if (!stat.employees.has(record.realName)) {
            stat.employees.set(record.realName, 0)
          }
          stat.employees.set(record.realName, stat.employees.get(record.realName) + value)
        }
      })
    })

    // 获取产品单位信息
    const productCodes = Array.from(productStats.keys())
    if (productCodes.length > 0) {
      const productInfoRes = await db.collection('product_library')
        .where({
          code: _.in(productCodes)
        })
        .get()

      productInfoRes.data.forEach(product => {
        if (productStats.has(product.code)) {
          const stat = productStats.get(product.code)
          stat.unit = product.unit || ''
        }
      })
    }

    // 计算进度百分比并排序
    const results = Array.from(productStats.values())
      .map(stat => {
        const progress = stat.target > 0 ? (stat.completed / stat.target) * 100 : 0
        return {
          product_code: stat.product_code,
          product_name: stat.product_name,
          unit: stat.unit,
          completed: stat.completed,
          target: stat.target,
          progress: Math.round(progress * 100) / 100,
          progress_str: `${stat.completed}/${stat.target}`,
          employees: Array.from(stat.employees.entries()).map(([name, value]) => ({
            name,
            value
          }))
        }
      })
      .filter(item => item.target > 0 || item.completed > 0) // 只显示有目标或有完成数的产品
      .sort((a, b) => b.completed - a.completed) // 按完成数降序排列

    return {
      code: 0,
      message: '获取成功',
      data: {
        timeRange: timeRange || 'week',
        startDate: new Date(startTimestamp),
        endDate: new Date(endTimestamp),
        products: results
      }
    }
  } catch (err) {
    console.error('getTeamProgress error:', err)
    return {
      code: -1,
      message: '获取失败',
      error: err
    }
  }
}
