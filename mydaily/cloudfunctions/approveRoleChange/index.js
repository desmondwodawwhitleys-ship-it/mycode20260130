
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 管理员审批角色变更
 */
exports.main = async (event, context) => {
  const { logId, status, rejectReason } = event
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
        message: '无权操作，仅管理员可审批'
      }
    }
    const logRes = await db.collection('role_change_logs').doc(logId).get()

    if (!logRes.data) {
      return {
        code: -2,
        message: '审批记录不存在'
      }
    }
    if (logRes.data.status !== 0) {
      return {
        code: -3,
        message: '该申请已被审批，请勿重复操作'
      }
    }
    await db.collection('role_change_logs').doc(logId).update({
      data: {
        status: status,
        admin_id: adminRes.data[0]._id,
        admin_name: adminRes.data[0].realName || '',
        reject_reason: rejectReason || '',
        approve_time: new Date(),
        update_time: new Date()
      }
    })
    if (status === 1) {
      await db.collection('users').doc(logRes.data.user_id).update({
        data: {
          position: logRes.data.new_position,
          update_time: new Date()
        }
      })
    }

    return {
      code: 0,
      message: status === 1 ? '审批通过' : '审批拒绝'
    }
  } catch (err) {
    return {
      code: -1,
      message: '审批失败',
      error: err
    }
  }
}
