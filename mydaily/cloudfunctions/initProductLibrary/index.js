const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()

/**
 * 初始化产品库数据
 * 插入29种银行产品到 product_library 集合
 */
exports.main = async (event, context) => {
  try {
    const products = [
      { name: "企微添客", code: "wechat_add_customer", unit: "户", category: "个人业务", sort_order: 1, is_active: true },
      { name: "三方绑卡", code: "third_bind_card", unit: "个", category: "个人业务", sort_order: 2, is_active: true },
      { name: "兴农通", code: "xingnongtong", unit: "户", category: "个人业务", sort_order: 3, is_active: true },
      { name: "升金有余", code: "shengjinyouyu", unit: "户", category: "个人业务", sort_order: 4, is_active: true },
      { name: "闭环信用卡", code: "closed_credit_card", unit: "张", category: "个人业务", sort_order: 5, is_active: true },
      { name: "个人养老金", code: "personal_pension", unit: "户", category: "个人业务", sort_order: 6, is_active: true },
      { name: "有效商户", code: "valid_merchant", unit: "户", category: "对公业务", sort_order: 7, is_active: true },
      { name: "社保卡", code: "social_security_card", unit: "张", category: "个人业务", sort_order: 8, is_active: true },
      { name: "个人理财", code: "personal_finance", unit: "万元", category: "理财业务", sort_order: 9, is_active: true },
      { name: "期交保险", code: "term_insurance", unit: "万元", category: "保险业务", sort_order: 10, is_active: true },
      { name: "趸交保险", code: "single_insurance", unit: "万元", category: "保险业务", sort_order: 11, is_active: true },
      { name: "新开对公结算户", code: "new_corporate_settle_account", unit: "户", category: "对公业务", sort_order: 12, is_active: true },
      { name: "新开对公基本户", code: "new_corporate_basic_account", unit: "户", category: "对公业务", sort_order: 13, is_active: true },
      { name: "普惠拓户", code: "puhui_expand", unit: "户", category: "对公业务", sort_order: 14, is_active: true },
      { name: "法人理财", code: "legal_finance", unit: "万元", category: "理财业务", sort_order: 15, is_active: true },
      { name: "贵金属销售", code: "precious_metal_sales", unit: "套", category: "贵金属业务", sort_order: 16, is_active: true },
      { name: "个人贵金属拓户", code: "personal_precious_metal", unit: "户", category: "贵金属业务", sort_order: 17, is_active: true },
      { name: "法人贵金属拓户", code: "legal_precious_metal", unit: "户", category: "贵金属业务", sort_order: 18, is_active: true },
      { name: "收费信使", code: "paid_messenger", unit: "个", category: "个人业务", sort_order: 19, is_active: true },
      { name: "公众号绑卡", code: "public_bind_card", unit: "户", category: "个人业务", sort_order: 20, is_active: true },
      { name: "车险", code: "car_insurance", unit: "个", category: "保险业务", sort_order: 21, is_active: true },
      { name: "权益类基金", code: "equity_fund", unit: "万元", category: "理财业务", sort_order: 22, is_active: true },
      { name: "债权类基金", code: "debt_fund", unit: "万元", category: "理财业务", sort_order: 23, is_active: true },
      { name: "基金定投", code: "fund_investment", unit: "户", category: "理财业务", sort_order: 24, is_active: true },
      { name: "三方存管", code: "third_party_custody", unit: "户", category: "个人业务", sort_order: 25, is_active: true },
      { name: "新开机构户", code: "new_institution_account", unit: "户", category: "对公业务", sort_order: 26, is_active: true },
      { name: "融e借", code: "rong_e_loan", unit: "万元", category: "个人业务", sort_order: 27, is_active: true },
      { name: "手机银行", code: "mobile_banking", unit: "个", category: "个人业务", sort_order: 28, is_active: true },
      { name: "柜台债", code: "counter_bond", unit: "个", category: "理财业务", sort_order: 29, is_active: true },
      { name: "活钱通", code: "huoqiantong", unit: "个", category: "个人业务", sort_order: 30, is_active: true },
      { name: "对公数字钱包", code: "corporate_digital_wallet", unit: "个", category: "对公业务", sort_order: 31, is_active: true }
    ]

    const now = new Date()
    const productsWithTime = products.map(p => ({
      ...p,
      create_time: now,
      update_time: now
    }))

    // 检查是否已存在数据
    const existingRes = await db.collection('product_library').limit(1).get()
    if (existingRes.data.length > 0) {
      return {
        code: 1,
        message: '产品库已存在数据，跳过初始化',
        count: existingRes.data.length
      }
    }

    // 批量插入产品数据
    const insertPromises = productsWithTime.map(product =>
      db.collection('product_library').add({ data: product })
    )

    const results = await Promise.all(insertPromises)

    return {
      code: 0,
      message: '产品库初始化成功',
      count: results.length,
      data: productsWithTime
    }
  } catch (err) {
    return {
      code: -1,
      message: '初始化失败',
      error: err
    }
  }
}
