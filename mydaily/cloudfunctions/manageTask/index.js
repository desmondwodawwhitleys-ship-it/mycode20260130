const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 任务配置管理云函数
 * 提供任务配置的增删改查功能，支持岗位级别和员工级别的配置
 */
exports.main = async (event, context) => {
  const { action, taskData, taskId, position, employeeId } = event

  try {
    switch (action) {
      case 'list':
        // 获取任务配置列表
        const where = {}
        if (position) {
          where.position = position
        }
        if (employeeId) {
          where.employee_id = employeeId
        }

        const listRes = await db.collection('task_config')
          .where(where)
          .get()

        return {
          code: 0,
          message: '获取成功',
          data: listRes.data
        }

      case 'add':
        // 新增任务配置
        if (!taskData) {
          return {
            code: -1,
            message: '缺少参数：taskData'
          }
        }

        if (!taskData.product_code || !taskData.score_weight) {
          return {
            code: -1,
            message: '缺少必要参数：product_code、score_weight'
          }
        }

        // 确定配置级别
        let configLevel = 'position'
        if (taskData.employee_id) {
          configLevel = 'employee'
        } else if (!taskData.position) {
          return {
            code: -1,
            message: '必须提供 position 或 employee_id'
          }
        }

        // 获取产品信息
        const productRes = await db.collection('product_library')
          .where({ code: taskData.product_code })
          .get()

        if (productRes.data.length === 0) {
          return {
            code: -1,
            message: `产品代码 ${taskData.product_code} 不存在`
          }
        }

        const product = productRes.data[0]

        // 检查是否已存在相同的配置
        const checkWhere = {
          product_code: taskData.product_code,
          config_level: configLevel
        }
        if (configLevel === 'position') {
          checkWhere.position = taskData.position
        } else {
          checkWhere.employee_id = taskData.employee_id
        }

        const checkRes = await db.collection('task_config')
          .where(checkWhere)
          .get()

        if (checkRes.data.length > 0) {
          return {
            code: -1,
            message: `该产品的${configLevel === 'position' ? '岗位' : '员工'}配置已存在`
          }
        }

        const now = new Date()
        const addRes = await db.collection('task_config').add({
          data: {
            product_code: taskData.product_code,
            product_name: product.name,
            position: taskData.position || '',
            employee_id: taskData.employee_id || '',
            employee_name: taskData.employee_name || '',
            target_value: taskData.target_value || 0,
            score_weight: taskData.score_weight,
            is_active: taskData.is_active !== undefined ? taskData.is_active : true,
            config_level: configLevel,
            create_time: now,
            update_time: now
          }
        })

        return {
          code: 0,
          message: '添加成功',
          data: {
            _id: addRes._id
          }
        }

      case 'update':
        // 更新任务配置
        if (!taskId) {
          return {
            code: -1,
            message: '缺少参数：taskId'
          }
        }

        const updateData = {
          update_time: new Date()
        }

        if (taskData) {
          if (taskData.target_value !== undefined) updateData.target_value = taskData.target_value
          if (taskData.score_weight !== undefined) updateData.score_weight = taskData.score_weight
          if (taskData.is_active !== undefined) updateData.is_active = taskData.is_active
          if (taskData.employee_name !== undefined) updateData.employee_name = taskData.employee_name
        }

        await db.collection('task_config').doc(taskId).update({
          data: updateData
        })

        return {
          code: 0,
          message: '更新成功'
        }

      case 'delete':
        // 删除任务配置
        if (!taskId) {
          return {
            code: -1,
            message: '缺少参数：taskId'
          }
        }

        await db.collection('task_config').doc(taskId).remove()

        return {
          code: 0,
          message: '删除成功'
        }

      case 'getByPosition':
        // 获取指定岗位的任务配置
        if (!position) {
          return {
            code: -1,
            message: '缺少参数：position'
          }
        }

        // 获取岗位级配置
        const positionRes = await db.collection('task_config')
          .where({
            position: position,
            config_level: 'position',
            is_active: true
          })
          .get()

        return {
          code: 0,
          message: '获取成功',
          data: {
            position: position,
            tasks: positionRes.data
          }
        }

      case 'getByEmployee':
        // 获取指定员工的任务配置（合并岗位级和员工级配置）
        if (!employeeId) {
          return {
            code: -1,
            message: '缺少参数：employeeId'
          }
        }

        // 获取用户信息
        const userRes = await db.collection('users').doc(employeeId).get()
        if (!userRes.data) {
          return {
            code: -1,
            message: '用户不存在'
          }
        }

        const user = userRes.data

        // 获取岗位级配置
        const positionTasksRes = await db.collection('task_config')
          .where({
            position: user.position,
            config_level: 'position',
            is_active: true
          })
          .get()

        // 获取员工级配置
        const employeeTasksRes = await db.collection('task_config')
          .where({
            employee_id: employeeId,
            config_level: 'employee',
            is_active: true
          })
          .get()

        // 合并配置（员工级覆盖岗位级）
        const taskMap = new Map()

        // 先添加岗位级配置
        positionTasksRes.data.forEach(task => {
          taskMap.set(task.product_code, { ...task, source: 'position' })
        })

        // 员工级配置覆盖岗位级配置
        employeeTasksRes.data.forEach(task => {
          taskMap.set(task.product_code, { ...task, source: 'employee' })
        })

        const mergedTasks = Array.from(taskMap.values())

        return {
          code: 0,
          message: '获取成功',
          data: {
            employee_id: employeeId,
            employee_name: user.realName || user.nickName,
            position: user.position,
            positionTasks: positionTasksRes.data,
            employeeTasks: employeeTasksRes.data,
            mergedTasks: mergedTasks
          }
        }

      default:
        return {
          code: -1,
          message: '未知操作类型'
        }
    }
  } catch (err) {
    console.error('manageTask error:', err)
    return {
      code: -1,
      message: '操作失败',
      error: err
    }
  }
}
