const app = getApp()
const util = require('../../utils/util')

Page({
  data: {
    realName: '',
    position: '',
    positionList: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    positionIndex: 0,
    indicators: []
  },

  onLoad(options) {
    if (options.realName) {
      this.setData({
        realName: options.realName,
        position: options.position
      })
      this.loadUserConfig()
    }
  },
  loadUserConfig() {
    const specialUsers = wx.getStorageSync('specialUserConfig') || []
    const userConfig = specialUsers.find(user => user.realName === this.data.realName)

    if (userConfig) {
      const positionIndex = this.data.positionList.indexOf(userConfig.position)
      this.setData({
        indicators: userConfig.indicators,
        positionIndex: positionIndex >= 0 ? positionIndex : 0
      })
    } else {
      // 默认指标配置
      this.setData({
        indicators: [
          { name: '企微添客', target: 5, unit: '个', category: '经营发展' },
          { name: '有效商户', target: 1, unit: '户', category: '经营发展' },
          { name: '闭环信用卡', target: 1, unit: '张', category: '经营发展' },
          { name: '升金有余', target: 5, unit: '个', category: '经营发展' },
          { name: '兴农通', target: 1, unit: '个', category: '经营发展' }
        ]
      })
    }
  },
  onRealNameChange(e) {
    this.setData({
      realName: e.detail.value
    })
  },
  onPositionChange(e) {
    const position = this.data.positionList[e.detail.value]
    this.setData({
      position: position,
      positionIndex: e.detail.value
    })
  },
  onTargetChange(e) {
    const index = e.currentTarget.dataset.index
    const value = parseInt(e.detail.value) || 0

    this.setData({
      [`indicators[${index}].target`]: value
    })
  },
  saveUserConfig() {
    const { realName, position, indicators } = this.data
    
    if (!realName) {
      wx.showToast({
        title: '请输入用户姓名',
        icon: 'none'
      })
      return
    }
    
    let specialUsers = wx.getStorageSync('specialUserConfig') || []
    const userIndex = specialUsers.findIndex(user => user.realName === realName)
    
    const userConfig = {
      realName,
      position,
      indicators
    }
    
    if (userIndex > -1) {
      specialUsers[userIndex] = userConfig
    } else {
      specialUsers.push(userConfig)
    }
    
    wx.setStorageSync('specialUserConfig', specialUsers)
    
    wx.showToast({
      title: '保存成功',
      icon: 'success',
      duration: 2000
    })
    
    setTimeout(() => {
      wx.navigateBack()
    }, 1500)
  }
})