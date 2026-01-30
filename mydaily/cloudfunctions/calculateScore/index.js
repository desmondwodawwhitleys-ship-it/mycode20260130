
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 计算经营发展得分
 * 根据员工填报的完成数量和任务目标计算得分
 * 并从 grades 集合汇总运营服务和内部管理得分
 */
exports.main = async (event, context) => {
  const { userId, weekNumber } = event
  if (!userId || !weekNumber) {
    return {
      code: -1,
      message: '参数错误：userId 和 weekNumber 都是必填参数'
    }
  }

  try {
    const userRes = await db.collection('users').doc(userId).get()
    if (!userRes.data) {
      return {
        code: -1,
        message: '用户不存在'
      }
    }
    const user = userRes.data
    const now = new Date()
    const year = now.getFullYear()
    const firstDayOfYear = new Date(year, 0, 1)
    const dayOfWeek = firstDayOfYear.getDay()
    let firstMonday = new Date(year, 0, 1)
    if (dayOfWeek === 0) {
      firstMonday.setDate(2)
    } else if (dayOfWeek <= 4) {
      firstMonday.setDate(1 - (dayOfWeek - 1))
    } else {
      firstMonday.setDate(1 + (8 - dayOfWeek))
    }
    const startDateObj = new Date(firstMonday)
    startDateObj.setDate(firstMonday.getDate() + (weekNumber - 1) * 7)

    const endDateObj = new Date(startDateObj)
    endDateObj.setDate(startDateObj.getDate() + 6)

    const startDate = `${startDateObj.getFullYear()}-${String(startDateObj.getMonth() + 1).padStart(2, '0')}-${String(startDateObj.getDate()).padStart(2, '0')}`
    const endDate = `${endDateObj.getFullYear()}-${String(endDateObj.getMonth() + 1).padStart(2, '0')}-${String(endDateObj.getDate()).padStart(2, '0')}`
    const gradesRes = await db.collection('grades').where({
      employeeId: userId,
      date: _.and([_.gte(startDate), _.lte(endDate)])
    }).get()
    let totalOperationScore = 0
    let totalManagementScore = 0
    let totalBusinessScoreFromGrades = 0

    gradesRes.data.forEach(grade => {
      const ops = grade.operationScores || {}
      let operationScore = 0
      if (ops.cashError !== undefined) {
        operationScore += (ops.cashError || 0) + (ops.centralReturn || 0) + (ops.remoteAuth || 0)
      } else if (ops.appointmentRate !== undefined) {
        operationScore += (ops.appointmentRate || 0) + (ops.migrationRate || 0) + (ops.platformTouch || 0)
      } else {
        operationScore += (ops.newCustomer || 0) + (ops.customerVisit || 0) + (ops.customerComplaint || 0)
      }
      totalOperationScore += operationScore
      const mgt = grade.managementScores || {}
      const managementScore = (mgt.attendance || 0) + (mgt.hygiene || 0) + (mgt.activity || 0)
      totalManagementScore += managementScore
      const businessScore = grade.businessScore || 0
      totalBusinessScoreFromGrades += businessScore
    })
    
    const dailyRes = await db.collection('daily_records').where({
      user_id: userId,
      week_number: weekNumber
    }).get()
    const taskConfigRes = await db.collection('task_config').where(
      _.or([
        {
          position: user.position,
          config_level: 'position',
          is_active: true
        },
        {
          employee_id: userId,
          config_level: 'employee',
          is_active: true
        }
      ])
    ).get()

    const taskConfigs = taskConfigRes.data

    // 合并任务配置（员工级覆盖岗位级）
    const taskMap = new Map()
    taskConfigs.forEach(task => {
      const key = task.product_code
      if (!taskMap.has(key)) {
        taskMap.set(key, task)
      } else {
        const existing = taskMap.get(key)
        // 员工级配置覆盖岗位级配置
        if (task.config_level === 'employee') {
          taskMap.set(key, task)
        }
      }
    })

    const mergedTasks = Array.from(taskMap.values())

    let totalBusinessScoreAuto = 0
    const itemScores = {}
    for (const task of mergedTasks) {
      const code = task.product_code
      const scoreWeight = task.score_weight
      const targetValue = task.target_value
      let totalCompleted = 0
      for (const record of dailyRes.data) {
        if (record.business_data && record.business_data[code]) {
          totalCompleted += record.business_data[code] || 0
        }
      }
      const completionRate = targetValue > 0 ? totalCompleted / targetValue : 0
      const itemScore = Math.min(scoreWeight * completionRate, scoreWeight * 1.2)
      itemScores[code] = {
        target: targetValue,
        completed: totalCompleted,
        rate: completionRate,
        score: itemScore,
        product_name: task.product_name
      }

      totalBusinessScoreAuto += itemScore
    }
    
    const finalBusinessScore = totalBusinessScoreFromGrades > 0 ? totalBusinessScoreFromGrades : totalBusinessScoreAuto
    const finalTotalScore = totalOperationScore + finalBusinessScore + totalManagementScore
    const weekRes = await db.collection('performance_records').where({
      user_id: userId,
      week_number: weekNumber
    }).get()
    if (weekRes.data.length > 0) {
      await db.collection('performance_records').doc(weekRes.data[0]._id).update({
        data: {
          operation_score: totalOperationScore,
          business_score: finalBusinessScore,
          management_score: totalManagementScore,
          business_items: itemScores,
          total_score: finalTotalScore,
          update_time: new Date()
        }
      })
    } else {
      await db.collection('performance_records').add({
        data: {
          user_id: userId,
          week_number: weekNumber,
          operation_score: totalOperationScore,
          business_score: finalBusinessScore,
          management_score: totalManagementScore,
          total_score: finalTotalScore,
          operation_items: {},
          business_items: itemScores,
          management_items: {},
          status: 1,
          submit_time: new Date(),
          create_time: new Date(),
          update_time: new Date()
        }
      })
    }
    return {
      code: 0,
      message: '计算成功',
      data: {
        totalOperationScore,
        finalBusinessScore,
        totalManagementScore,
        totalScore: finalTotalScore,
        itemScores: itemScores
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '计算失败',
      error: err
    }
  }
}
