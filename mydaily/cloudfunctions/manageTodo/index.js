
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 待办管理
 * 创建、更新、删除待办
 */
exports.main = async (event, context) => {
  const { action, todoData } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const userRes = await db.collection('users').where({
      openid: openid
    }).get()
    const userId = userRes.data[0]._id

    if (action === 'create') {
      const result = await db.collection('todo_items').add({
        data: {
          title: todoData.title,
          description: todoData.description || '',
          type: todoData.type || 'personal',
          creator_id: userId,
          assignee_ids: todoData.assignee_ids || [userId],
          is_visible: todoData.is_visible !== false,
          due_date: todoData.due_date || null,
          status: 'pending',
          confirm_required: todoData.confirm_required || false,
          confirmed: false,
          create_time: new Date(),
          update_time: new Date()
        }
      })
      return {
        code: 0,
        message: '创建成功',
        data: result._id
      }
    } else if (action === 'update') {
      await db.collection('todo_items').doc(todoData._id).update({
        data: {
          ...todoData,
          update_time: new Date()
        }
      })
      return {
        code: 0,
        message: '更新成功'
      }
    } else if (action === 'delete') {
      await db.collection('todo_items').doc(todoData._id).remove()
      return {
        code: 0,
        message: '删除成功'
      }
    } else if (action === 'complete') {
      await db.collection('todo_items').doc(todoData._id).update({
        data: {
          status: 'completed',
          completion_time: new Date(),
          update_time: new Date()
        }
      })
      return {
        code: 0,
        message: '完成成功'
      }
    } else if (action === 'confirm') {
      await db.collection('todo_items').doc(todoData._id).update({
        data: {
          confirmed: true,
          update_time: new Date()
        }
      })
      await db.collection('todo_confirm_logs').add({
        data: {
          todo_id: todoData._id,
          completer_id: todoData.completer_id || userId,
          confirmer_id: userId,
          create_time: new Date()
        }
      })
      return {
        code: 0,
        message: '确认成功'
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '操作失败',
      error: err
    }
  }
}
