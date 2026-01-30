
const app = getApp()
const util = require('../../utils/util')

Page({
  data: {
    reportDate: '',
    numberList: [],
    businessIndicators: [],
    formData: {},
    businessTotalScore: 0,
    canSubmit: true,
    isSubmitted: false,
    userInfo: null,
    totalCompletion: 0,
    hasAnyYesterdayData: false,
    showBonus: {},
    showSuccessModal: false,
    completedCount: 0
  },

  onLoad(options) {
    this.initNumberList()

    const today = new Date()
    const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    this.setData({
      reportDate: dateStr
    })
    this.loadUserInfo()
  },
  initNumberList() {
    const numberList = []
    for (let i = 0; i <= 1000; i++) {
      numberList.push(i)
    }
    this.setData({ numberList })
  },
  loadUserInfo() {
    const userInfo = util.getUserInfo()
    if (!userInfo || !userInfo.isTeamMember) {
      wx.showToast({
        title: '此功能仅供团队内部使用',
        icon: 'none',
        duration: 2000
      })
      setTimeout(() => {
        wx.navigateTo({
          url: '/pages/no-permission/index'
        })
      }, 2000)
      return
    }

    if (!userInfo.position) {
      wx.reLaunch({
        url: '/pages/employee-login/index'
      })
      return
    }

    this.setData({ userInfo })
    this.loadIndicatorsByPosition(userInfo.position)
    this.loadTodayData()
  },
  loadIndicatorsByPosition(position) {
    const mockIndicators = this.getMockIndicators(position, this.data.userInfo)
    const formData = {}
    const showBonus = {}

    mockIndicators.forEach(indicator => {
      formData[indicator.code] = 0
      formData[`${indicator.code}Index`] = 0
      formData[`${indicator.code}Score`] = 0
      formData[`${indicator.code}Completion`] = 0
      showBonus[indicator.code] = false
      indicator.baseScore = 0
      indicator.bonusScore = 0
      if (indicator.target > 0) {
        const quickValues = []
        if (indicator.target >= 10) {
          quickValues.push(1, 3, 5, 10)
        } else {
          quickValues.push(1, 2, 3, 4)
        }
        indicator.quickValues = quickValues
      }
    })
    const yesterdayData = this.loadYesterdayData()
    let hasAnyYesterdayData = false
    mockIndicators.forEach(indicator => {
      if (yesterdayData[indicator.code]) {
        indicator.hasYesterdayData = true
        indicator.yesterdayValue = yesterdayData[indicator.code]
        hasAnyYesterdayData = true
      }
    })

    this.setData({
      businessIndicators: mockIndicators,
      formData,
      showBonus,
      hasAnyYesterdayData
    })
  },
  loadYesterdayData() {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayDate = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
    
    const yesterdayReport = wx.getStorageSync(`report_${yesterdayDate}`) || {}
    return yesterdayReport
  },
  useYesterdayData(e) {
    const code = e.currentTarget.dataset.code
    const businessIndicators = this.data.businessIndicators
    const indicator = businessIndicators.find(item => item.code === code)
    
    if (indicator && indicator.yesterdayValue) {
      const yesterdayValue = indicator.yesterdayValue
      const index = this.data.numberList.indexOf(yesterdayValue)
      
      this.setData({
        [`formData.${code}`]: yesterdayValue,
        [`formData.${code}Index`]: index || 0,
        [`formData.${code}Completion`]: Math.min(Math.round((yesterdayValue / indicator.target) * 100), 100)
      })

      this.calculateScores()
      this.checkCanSubmit()
      this.saveTempData()
      
      wx.showToast({
        title: '已使用昨日数据',
        icon: 'success'
      })
    }
  },
  onSliderChange(e) {
    const code = e.currentTarget.dataset.code
    const completion = e.detail.value
    
    this.updateSliderData(code, completion)
  },
  onSliderChanging(e) {
    const code = e.currentTarget.dataset.code
    const completion = e.detail.value
    
    this.setData({
      [`formData.${code}Completion`]: completion
    })
  },
  updateSliderData(code, completion) {
    const businessIndicators = this.data.businessIndicators
    const indicator = businessIndicators.find(item => item.code === code)
    
    if (indicator) {
      const suggestedValue = Math.round((completion / 100) * indicator.target)
      const index = this.data.numberList.indexOf(suggestedValue)
      
      this.setData({
        [`formData.${code}`]: suggestedValue,
        [`formData.${code}Index`]: index || 0,
        [`formData.${code}Completion`]: completion
      })

      this.calculateScores()
      this.checkCanSubmit()
      this.saveTempData()
    }
  },
  getMockIndicators(position, userInfo) {
    const indicators = {
      '客服经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '个', scoreWeight: 5 },
        { code: 'third_bind', name: '三方绑卡', target: 30, unit: '个', scoreWeight: 5 },
        { code: 'xingnongtong', name: '兴农通', target: 5, unit: '个', scoreWeight: 5 },
        { code: 'shengjin', name: '升金有余', target: 5, unit: '个', scoreWeight: 5 },
        { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张', scoreWeight: 10 }
      ],
      '大堂经理': [
        { code: 'wechat_add', name: '企微添客', target: 10, unit: '个', scoreWeight: 3 },
        { code: 'third_bind', name: '三方绑卡', target: 50, unit: '个', scoreWeight: 3 },
        { code: 'xingnongtong', name: '兴农通', target: 10, unit: '个', scoreWeight: 3 },
        { code: 'shengjin', name: '升金有余', target: 10, unit: '个', scoreWeight: 3 },
        { code: 'personal_pension', name: '个人养老金', target: 5, unit: '个', scoreWeight: 6 },
        { code: 'valid_merchant', name: '有效商户', target: 1, unit: '户', scoreWeight: 6 },
        { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张', scoreWeight: 8 },
        { code: 'social_card', name: '社保卡', target: 1, unit: '张', scoreWeight: 8 }
      ],
      '个人客户经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '户', scoreWeight: 10 },
        { code: 'credit_card', name: '闭环信用卡', target: 2, unit: '张', scoreWeight: 10 },
        { code: 'personal_wealth', name: '个人理财', target: 100, unit: '万元', scoreWeight: 10 },
        { code: 'insurance', name: '保险', target: 1, unit: '万元', scoreWeight: 10 },
        { code: 'credit_loan', name: '信用贷款', target: 1, unit: '万元', scoreWeight: 10 }
      ],
      '普惠客户经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '户', scoreWeight: 10 },
        { code: 'public_account', name: '对公开户', target: 2, unit: '户', scoreWeight: 10 },
        { code: 'valid_merchant', name: '有效商户', target: 1, unit: '户', scoreWeight: 10 },
        { code: 'credit_card', name: '闭环信用卡', target: 2, unit: '张', scoreWeight: 10 },
        { code: 'inclusive_expand', name: '普惠拓户', target: 1, unit: '户', scoreWeight: 10 }
      ]
    }

    let positionIndicators = indicators[position] || []
    if (userInfo) {
      if (userInfo.realName === '顾巧云') {
        positionIndicators = [
          { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张', scoreWeight: 10 },
          { code: 'counter_debt', name: '柜台债', target: 2, unit: '个', scoreWeight: 5 },
          { code: 'legal_wealth', name: '法人理财', target: 1, unit: '万元', scoreWeight: 10 }
        ]
      }
      if (userInfo.realName === '朱勇衡') {
        positionIndicators = [
          { code: 'wechat_add', name: '企微添客', target: 5, unit: '个', scoreWeight: 10 },
          { code: 'valid_merchant', name: '有效商户', target: 1, unit: '户', scoreWeight: 10 },
          { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张', scoreWeight: 10 },
          { code: 'shengjin', name: '升金有余', target: 5, unit: '个', scoreWeight: 10 },
          { code: 'xingnongtong', name: '兴农通', target: 1, unit: '个', scoreWeight: 10 }
        ]
      }
    }

    return positionIndicators
  },

  onShow() {
    const userInfo = util.getUserInfo()
    if (userInfo && userInfo.position) {
      this.setData({ userInfo })
    }
  },
  loadTodayData() {
    const todayData = wx.getStorageSync('todayReport') || {}
    const formData = { ...this.data.formData }
    Object.keys(todayData).forEach(code => {
      if (formData[code] !== undefined) {
        const value = todayData[code]
        formData[code] = value
        formData[`${code}Index`] = value
      }
    })
    const todaySubmitted = wx.getStorageSync('todaySubmitted') || false
    this.setData({ formData, isSubmitted: todaySubmitted })
    this.calculateScores()
    this.checkCanSubmit()
  },
  onIndicatorChange(e) {
    const code = e.currentTarget.dataset.code
    const index = e.detail.value
    const value = this.data.numberList[index]

    this.setData({
      [`formData.${code}`]: value,
      [`formData.${code}Index`]: index
    })

    this.calculateScores()
    this.checkCanSubmit()
    this.saveTempData()
  },
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = parseInt(e.detail.value) || 0

    const updates = {}
    updates[field] = value

    this.setData(updates)
    this.calculateScores()
    this.checkCanSubmit()
    this.saveTempData()
  },
  calculateScores() {
    const { businessIndicators, formData } = this.data
    let businessTotalScore = 0
    let totalCompletion = 0
    let completedCount = 0

    businessIndicators.forEach((indicator, index) => {
      const code = indicator.code
      const value = formData[code] || 0
      const target = indicator.target
      const scoreWeight = indicator.scoreWeight
      let score = 0
      if (value > 0 && target > 0) {
        score = parseFloat(Math.min(scoreWeight * (value / target), scoreWeight * 1.2).toFixed(1))
      }
      let completion = 0
      if (target > 0 && value > 0) {
        completion = Math.min(Math.round((value / target) * 100), 120)
      }
      if (value > 0) {
        completedCount++
      }
      const baseScore = target > 0 ? parseFloat((target * scoreWeight / 7).toFixed(1)) : 0
      const bonusScore = value > target ? parseFloat(((value - target) * scoreWeight / 7 * 0.2).toFixed(1)) : 0

      this.setData({
        [`formData.${code}Score`]: score,
        [`formData.${code}Completion`]: completion,
        [`businessIndicators[${index}].baseScore`]: baseScore,
        [`businessIndicators[${index}].bonusScore`]: bonusScore
      })

      businessTotalScore += score
      totalCompletion += completion
    })
    if (businessIndicators.length > 0) {
      totalCompletion = Math.round(totalCompletion / businessIndicators.length)
    }

    this.setData({
      businessTotalScore: parseFloat(businessTotalScore.toFixed(1)),
      totalCompletion,
      completedCount
    });
  },
  checkCanSubmit() {
    const { formData, businessIndicators } = this.data
    let hasData = false

    businessIndicators.forEach(indicator => {
      if (formData[indicator.code] > 0) {
        hasData = true
      }
    })

    this.setData({ canSubmit: hasData })
  },
  onNumberInput(e) {
    const code = e.currentTarget.dataset.code
    const value = parseInt(e.detail.value) || 0

    this.setData({
      [`formData.${code}`]: value
    })

    this.calculateScores()
    this.checkCanSubmit()
    this.saveTempData()
  },
  adjustValue(e) {
    const { code, delta, step } = e.currentTarget.dataset
    const currentValue = this.data.formData[code] || 0
    const newValue = Math.max(0, currentValue + delta * step)

    this.setData({
      [`formData.${code}`]: newValue
    })

    this.calculateScores()
    this.checkCanSubmit()
    this.saveTempData()
  },
  setQuickValue(e) {
    const { code, value } = e.currentTarget.dataset

    this.setData({
      [`formData.${code}`]: value
    })

    this.calculateScores()
    this.checkCanSubmit()
    this.saveTempData()

    wx.showToast({
      title: `已设置为${value}`,
      icon: 'none',
      duration: 1000
    })
  },
  copyAllYesterdayData() {
    const { businessIndicators, formData } = this.data
    const updates = {}
    let copiedCount = 0

    businessIndicators.forEach(indicator => {
      if (indicator.hasYesterdayData && indicator.yesterdayValue > 0) {
        const code = indicator.code
        updates[`formData.${code}`] = indicator.yesterdayValue
        copiedCount++
      }
    })

    if (copiedCount > 0) {
      this.setData(updates)
      this.calculateScores()
      this.checkCanSubmit()
      this.saveTempData()

      wx.showToast({
        title: `已复制${copiedCount}项数据`,
        icon: 'success'
      })
    } else {
      wx.showToast({
        title: '暂无昨日数据',
        icon: 'none'
      })
    }
  },
  clearAllData() {
    const { businessIndicators } = this.data
    const updates = {}

    businessIndicators.forEach(indicator => {
      updates[`formData.${indicator.code}`] = 0
    })

    wx.showModal({
      title: '确认清空',
      content: '确定要清空所有数据吗？',
      success: (res) => {
        if (res.confirm) {
          this.setData(updates)
          this.calculateScores()
          this.checkCanSubmit()
          this.saveTempData()

          wx.showToast({
            title: '已清空',
            icon: 'success'
          })
        }
      }
    })
  },
  toggleBonus(e) {
    const code = e.currentTarget.dataset.code
    const currentShow = this.data.showBonus[code] || false

    this.setData({
      [`showBonus.${code}`]: !currentShow
    })
  },
  closeSuccessModal() {
    this.setData({
      showSuccessModal: false
    })
    setTimeout(() => {
      wx.navigateBack()
    }, 300)
  },
  saveTempData() {
    const { formData, reportDate, businessIndicators } = this.data
    const data = {
      timestamp: new Date().getTime()
    }

    businessIndicators.forEach(indicator => {
      const code = indicator.code
      data[code] = formData[code] || 0
    })

    wx.setStorageSync('tempReport', data)
  },
  onSubmit() {
    const { canSubmit, formData, reportDate, businessIndicators, isSubmitted } = this.data

    if (!canSubmit) {
      wx.showToast({
        title: '请至少填写一项指标',
        icon: 'none',
        duration: 2000
      })
      return
    }
    if (isSubmitted) {
      wx.showModal({
        title: '提示',
        content: '确定要修改已提交的数据吗？',
        success: (res) => {
          if (res.confirm) {
            this.setData({ isSubmitted: false })
            wx.setStorageSync('todaySubmitted', false)
          }
        }
      })
      return
    }
    wx.showLoading({
      title: '提交中...',
      mask: true
    })
    this.submitToCloud()
  },
  async submitToCloud() {
    try {
      const db = wx.cloud.database()
      const { reportDate, formData, businessIndicators } = this.data
      const businessData = {}
      businessIndicators.forEach(indicator => {
        businessData[indicator.code] = formData[indicator.code] || 0
      })
      await db.collection('daily_records').add({
        data: {
          openid: this.data.userInfo.openid,
          realName: this.data.userInfo.realName || '',
          position: this.data.userInfo.position,
          date: new Date(reportDate),
          business_data: businessData,
          business_score: this.data.businessTotalScore,
          status: 1,
          submit_time: new Date(),
          create_time: new Date()
        }
      })

      // 调用 calculateScore 云函数计算总分
      try {
        const weekNumber = util.getWeekNumber(new Date(reportDate))
        const calculateRes = await wx.cloud.callFunction({
          name: 'calculateScore',
          data: {
            userId: this.data.userInfo._id,
            weekNumber: weekNumber
          }
        })

        if (calculateRes.result.code === 0) {
          console.log('业绩总分计算成功：', calculateRes.result.data)
        } else {
          console.error('业绩总分计算失败：', calculateRes.result.message)
        }
      } catch (calcErr) {
        console.error('调用 calculateScore 云函数失败：', calcErr)
      }

      wx.setStorageSync('todayReport', businessData)
      wx.setStorageSync('todaySubmitted', true)
      this.setData({ isSubmitted: true })

      wx.hideLoading()
      this.setData({
        showSuccessModal: true,
        isSubmitted: true
      })

    } catch (err) {
      wx.hideLoading()
      wx.showToast({
        title: '提交失败，请重试',
        icon: 'none',
        duration: 2000
      })
    }
  }
})
