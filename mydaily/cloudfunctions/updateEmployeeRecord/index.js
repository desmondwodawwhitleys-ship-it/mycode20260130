
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 管理员更新员工填报数据
 */
exports.main = async (event, context) => {
  const { recordId, businessData, businessScore } = event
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
        message: '无权操作，仅管理员可修改员工数据'
      }
    }
    const recordRes = await db.collection('daily_records').doc(recordId).get()

    if (!recordRes.data) {
      return {
        code: -2,
        message: '填报记录不存在'
      }
    }
    const updateData = {
      update_time: new Date()
    }

    if (businessData) {
      updateData.business_data = businessData
    }

    if (businessScore !== undefined) {
      updateData.business_score = businessScore
    }

    await db.collection('daily_records').doc(recordId).update({
      data: updateData
    })

    return {
      code: 0,
      message: '更新成功'
    }
  } catch (err) {
    return {
      code: -1,
      message: '更新失败',
      error: err
    }
  }
}
