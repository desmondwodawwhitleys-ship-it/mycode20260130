
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 获取待办列表
 */
exports.main = async (event, context) => {
  const { userId, date, type } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const userRes = await db.collection('users').where({
      openid: openid
    }).get()
    const currentUser = userRes.data[0]
    const userId = currentUser._id
    const query = {
      _openid: openid
    }
    const $ = db.command.aggregate
    const res = await db.collection('todo_items')
      .aggregate()
      .match(
        _.or([
          { creator_id: userId },
          { assignee_ids: userId }
        ])
      )
      .match(
        _.or([
          { is_visible: true },
          { creator_id: userId }
        ])
      )
      .sort({
        create_time: -1
      })
      .end()
    let todos = res.list.filter(item => {
      if (type === 'personal') {
        return item.type === 'personal'
      } else if (type === 'team') {
        return item.type === 'team'
      }
      return true
    })
    if (date) {
      todos = todos.filter(item => {
        if (!item.due_date) return false
        const dueDate = new Date(item.due_date)
        const queryDate = new Date(date)
        return dueDate.toDateString() === queryDate.toDateString()
      })
    }

    return {
      code: 0,
      message: '获取成功',
      data: todos
    }
  } catch (err) {
    return {
      code: -1,
      message: '获取失败',
      error: err
    }
  }
}
