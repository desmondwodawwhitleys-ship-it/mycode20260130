
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 管理员打分
 * 评定运营服务和内部管理得分
 */
exports.main = async (event, context) => {
  const { 
    userId, 
    weekNumber, 
    operationScore, 
    managementScore,
    operationItems,
    managementItems 
  } = event

  const wxContext = cloud.getWXContext()

  try {
    const userRes = await db.collection('users').where({
      openid: wxContext.OPENID
    }).get()
    if (userRes.data.length === 0 || userRes.data[0].role !== 1) {
      return {
        code: -1,
        message: '无权限操作'
      }
    }
    const weekRes = await db.collection('performance_records').where({
      user_id: userId,
      week_number: weekNumber
    }).get()

    if (weekRes.data.length > 0) {
      await db.collection('performance_records').doc(weekRes.data[0]._id).update({
        data: {
          operation_score: operationScore,
          management_score: managementScore,
          operation_items: operationItems || {},
          management_items: managementItems || {},
          total_score: operationScore + weekRes.data[0].business_score + managementScore,
          status: 2,
          confirm_time: new Date(),
          modifier_id: userRes.data[0]._id,
          update_time: new Date()
        }
      })
    } else {
      await db.collection('performance_records').add({
        data: {
          user_id: userId,
          week_number: weekNumber,
          operation_score: operationScore,
          business_score: 0,
          management_score: managementScore,
          total_score: operationScore + managementScore,
          operation_items: operationItems || {},
          business_items: {},
          management_items: managementItems || {},
          status: 2,
          submit_time: new Date(),
          confirm_time: new Date(),
          modifier_id: userRes.data[0]._id,
          create_time: new Date(),
          update_time: new Date()
        }
      })
    }

    return {
      code: 0,
      message: '打分成功'
    }
  } catch (err) {
    return {
      code: -1,
      message: '打分失败',
      error: err
    }
  }
}
