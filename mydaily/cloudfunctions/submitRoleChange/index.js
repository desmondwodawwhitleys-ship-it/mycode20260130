
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 提交角色变更申请
 */
exports.main = async (event, context) => {
  const { position, reason } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const userRes = await db.collection('users').where({
      openid: openid
    }).get()

    if (userRes.data.length === 0) {
      return {
        code: -1,
        message: '用户不存在'
      }
    }

    const user = userRes.data[0]
    const pendingRes = await db.collection('role_change_logs').where({
      openid: openid,
      status: 0
    }).get()

    if (pendingRes.data.length > 0) {
      return {
        code: -2,
        message: '已有待审批的角色变更申请，请等待管理员审批'
      }
    }
    if (user.position === position) {
      return {
        code: -3,
        message: '当前角色已是该角色，无需变更'
      }
    }
    await db.collection('role_change_logs').add({
      data: {
        openid: openid,
        user_id: user._id,
        user_name: user.realName || '',
        current_position: user.position || '未设置',
        new_position: position,
        reason: reason || '',
        status: 0,
        create_time: new Date(),
        update_time: new Date()
      }
    })

    return {
      code: 0,
      message: '角色变更申请已提交，等待管理员审批'
    }
  } catch (err) {
    return {
      code: -1,
      message: '提交失败',
      error: err
    }
  }
}
