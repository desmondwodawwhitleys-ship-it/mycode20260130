
const cloud = require('../../utils/cloud')
const util = require('../../utils/util')

Page({
  data: {
    date: '',
    weekday: '',
    businessIndicators: [],
    formData: {},
    canEdit: false,
    userId: ''
  },

  onLoad(options) {
    const { date } = options
    if (!date) {
      wx.navigateBack()
      return
    }

    const d = new Date(date)
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    
    this.setData({
      date: util.formatDate(d),
      weekday: weekdays[d.getDay()],
      canEdit: util.isToday(d)
    })

    this.loadUserInfo()
    this.loadIndicators()
  },
  async loadUserInfo() {
    const userInfo = util.getUserInfo()
    if (userInfo) {
      this.setData({ userId: userInfo._id })
      this.loadRecord()
    }
  },
  async loadIndicators() {
    const userInfo = util.getUserInfo()
    if (!userInfo || !userInfo.position) return
    const mockIndicators = this.getMockIndicators(userInfo.position, userInfo)
    this.setData({ businessIndicators: mockIndicators })
  },
  getMockIndicators(position, userInfo) {
    const indicators = {
      '客服经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '个' },
        { code: 'third_bind', name: '三方绑卡', target: 30, unit: '个' },
        { code: 'xingnongtong', name: '兴农通', target: 5, unit: '个' },
        { code: 'shengjin', name: '升金有余', target: 5, unit: '个' },
        { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张' }
      ],
      '大堂经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '个' },
        { code: 'third_bind', name: '三方绑卡', target: 50, unit: '个' },
        { code: 'xingnongtong', name: '兴农通', target: 10, unit: '个' },
        { code: 'shengjin', name: '升金有余', target: 10, unit: '个' },
        { code: 'personal_pension', name: '个人养老金', target: 5, unit: '个' },
        { code: 'valid_merchant', name: '有效商户', target: 1, unit: '户' },
        { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张' },
        { code: 'social_card', name: '社保卡', target: 1, unit: '张' }
      ],
      '个人客户经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '户' },
        { code: 'credit_card', name: '闭环信用卡', target: 2, unit: '张' },
        { code: 'personal_wealth', name: '个人理财', target: 10, unit: '万元' },
        { code: 'insurance', name: '保险', target: 1, unit: '万元' },
        { code: 'credit_loan', name: '信用贷款', target: 1, unit: '户' }
      ],
      '普惠客户经理': [
        { code: 'wechat_add', name: '企微添客', target: 5, unit: '户' },
        { code: 'public_account', name: '对公开户', target: 2, unit: '户' },
        { code: 'valid_merchant', name: '有效商户', target: 1, unit: '户' },
        { code: 'credit_card', name: '闭环信用卡', target: 2, unit: '张' },
        { code: 'inclusive_expand', name: '普惠拓户', target: 1, unit: '户' }
      ]
    }

    let positionIndicators = indicators[position] || []
    if (position === '客服经理' && userInfo) {
      if (userInfo.realName === '顾巧云') {
        positionIndicators = [
          { code: 'credit_card', name: '闭环信用卡', target: 1, unit: '张' },
          { code: 'counter_debt', name: '柜台债', target: 2, unit: '个' },
          { code: 'legal_wealth', name: '法人理财', target: 1, unit: '万元' }
        ]
      } else {
        const bindCardIndex = positionIndicators.findIndex(item => item.code === 'third_bind')
        if (bindCardIndex !== -1) {
          positionIndicators[bindCardIndex].target = 30
        }
      }
    }

    return positionIndicators
  },
  async loadRecord() {
  },
  onInputChange(e) {
    const { code } = e.currentTarget.dataset
    const value = e.detail.value
    this.setData({
      [`formData.${code}`]: value
    })
  },
  async onSubmit() {
    util.showLoading('提交中...')

    try {
      const businessData = { ...this.data.formData }
      const weekNumber = util.getWeekNumber(new Date(this.data.date))

      await cloud.submitPerformance({
        userId: this.data.userId,
        date: this.data.date,
        weekNumber,
        businessData
      })
      await cloud.calculateScore({
        userId: this.data.userId,
        weekNumber
      })
      
      util.showSuccess('提交成功')
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    } catch (err) {
    } finally {
      util.hideLoading()
    }
  }
})
