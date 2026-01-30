const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const _ = db.command

/**
 * 产品库管理云函数
 * 提供产品库的增删改查功能
 */
exports.main = async (event, context) => {
  const { action, productData, productId, category, is_active } = event

  try {
    switch (action) {
      case 'list':
        // 获取产品列表
        const where = {}
        if (category) {
          where.category = category
        }
        if (is_active !== undefined) {
          where.is_active = is_active
        }

        const listRes = await db.collection('product_library')
          .where(where)
          .orderBy('sort_order', 'asc')
          .get()

        return {
          code: 0,
          message: '获取成功',
          data: listRes.data
        }

      case 'add':
        // 新增产品
        if (!productData || !productData.name || !productData.code || !productData.unit) {
          return {
            code: -1,
            message: '缺少必要参数：name、code、unit'
          }
        }

        // 检查产品代码是否已存在
        const checkRes = await db.collection('product_library')
          .where({ code: productData.code })
          .get()

        if (checkRes.data.length > 0) {
          return {
            code: -1,
            message: `产品代码 ${productData.code} 已存在`
          }
        }

        const now = new Date()
        const addRes = await db.collection('product_library').add({
          data: {
            name: productData.name,
            code: productData.code,
            unit: productData.unit,
            category: productData.category || '其他',
            sort_order: productData.sort_order || 0,
            is_active: productData.is_active !== undefined ? productData.is_active : true,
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
        // 更新产品
        if (!productId) {
          return {
            code: -1,
            message: '缺少参数：productId'
          }
        }

        const updateData = {
          update_time: new Date()
        }

        if (productData.name) updateData.name = productData.name
        if (productData.unit) updateData.unit = productData.unit
        if (productData.category !== undefined) updateData.category = productData.category
        if (productData.sort_order !== undefined) updateData.sort_order = productData.sort_order
        if (productData.is_active !== undefined) updateData.is_active = productData.is_active

        await db.collection('product_library').doc(productId).update({
          data: updateData
        })

        return {
          code: 0,
          message: '更新成功'
        }

      case 'delete':
        // 删除产品
        if (!productId) {
          return {
            code: -1,
            message: '缺少参数：productId'
          }
        }

        // 检查是否被任务配置引用
        const taskCheckRes = await db.collection('task_config')
          .where({ product_code: productId })
          .get()

        if (taskCheckRes.data.length > 0) {
          return {
            code: -1,
            message: '该产品正在被任务配置使用，无法删除'
          }
        }

        await db.collection('product_library').doc(productId).remove()

        return {
          code: 0,
          message: '删除成功'
        }

      case 'getById':
        // 获取单个产品详情
        if (!productId) {
          return {
            code: -1,
            message: '缺少参数：productId'
          }
        }

        const getRes = await db.collection('product_library').doc(productId).get()

        if (!getRes.data) {
          return {
            code: -1,
            message: '产品不存在'
          }
        }

        return {
          code: 0,
          message: '获取成功',
          data: getRes.data
        }

      default:
        return {
          code: -1,
          message: '未知操作类型'
        }
    }
  } catch (err) {
    console.error('manageProduct error:', err)
    return {
      code: -1,
      message: '操作失败',
      error: err
    }
  }
}
