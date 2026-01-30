
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 业绩填报
 * 员工每日填报经营发展指标完成数量
 */
exports.main = async (event, context) => {
  const { 
    userId, 
    date, 
    businessData,
    weekNumber 
  } = event

  const wxContext = cloud.getWXContext()

  try {
    const existingRes = await db.collection('daily_records').where({
      user_id: userId,
      date: date
    }).get()

    if (existingRes.data.length > 0) {
      await db.collection('daily_records').doc(existingRes.data[0]._id).update({
        data: {
          business_data: businessData,
          status: 1,
          submit_time: new Date(),
          update_time: new Date()
        }
      })
      return {
        code: 0,
        message: '更新成功',
        data: existingRes.data[0]._id
      }
    } else {
      const result = await db.collection('daily_records').add({
        data: {
          user_id: userId,
          date: date,
          week_number: weekNumber,
          business_data: businessData,
          business_score: 0,
          status: 1,
          submit_time: new Date(),
          create_time: new Date(),
          update_time: new Date()
        }
      })
      return {
        code: 0,
        message: '提交成功',
        data: result._id
      }
    }
  } catch (err) {
    return {
      code: -1,
      message: '提交失败',
      error: err
    }
  }
}
