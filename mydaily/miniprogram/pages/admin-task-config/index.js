
const app = getApp()
const util = require('../../utils/util')

Page({
  data: {
    selectedPosition: '客服经理',
    positionList: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    indicatorConfig: [],
    specialUserConfig: []
  },

  onLoad(options) {
    this.loadIndicatorConfig()
    this.loadSpecialUserConfig()
  },
  loadIndicatorConfig() {
    const position = this.data.selectedPosition
    const indicators = this.getIndicatorsByPosition(position)

    this.setData({
      indicatorConfig: indicators
    })
  },
  getIndicatorsByPosition(position) {
    // 先检查缓存
    const cachedConfig = wx.getStorageSync(`taskConfig_${position}`)
    if (cachedConfig && Array.isArray(cachedConfig)) {
      return cachedConfig
    }

    // 缓存不存在，返回默认配置
    const config = {
      '客服经理': [
        { name: '企微添客', target: 5, unit: '个', category: '经营发展' },
        { name: '三方绑卡', target: 30, unit: '个', category: '经营发展' },
        { name: '兴农通', target: 5, unit: '个', category: '经营发展' },
        { name: '升金有余', target: 5, unit: '个', category: '经营发展' },
        { name: '闭环信用卡', target: 1, unit: '张', category: '经营发展' }
      ],
      '大堂经理': [
        { name: '企微添客', target: 10, unit: '个', category: '经营发展' },
        { name: '三方绑卡', target: 50, unit: '个', category: '经营发展' },
        { name: '兴农通', target: 10, unit: '个', category: '经营发展' },
        { name: '升金有余', target: 10, unit: '个', category: '经营发展' },
        { name: '个人养老金', target: 5, unit: '个', category: '经营发展' },
        { name: '有效商户', target: 1, unit: '户', category: '经营发展' },
        { name: '闭环信用卡', target: 1, unit: '张', category: '经营发展' },
        { name: '社保卡', target: 1, unit: '张', category: '经营发展' }
      ],
      '个人客户经理': [
        { name: '企微添客', target: 5, unit: '户', category: '经营发展' },
        { name: '闭环信用卡', target: 2, unit: '张', category: '经营发展' },
        { name: '个人理财', target: 100, unit: '万元', category: '经营发展' },
        { name: '保险', target: 1, unit: '万元', category: '经营发展' },
        { name: '信用贷款', target: 1, unit: '万元', category: '经营发展' }
      ],
      '普惠客户经理': [
        { name: '企微添客', target: 5, unit: '户', category: '经营发展' },
        { name: '对公开户', target: 2, unit: '户', category: '经营发展' },
        { name: '有效商户', target: 1, unit: '户', category: '经营发展' },
        { name: '闭环信用卡', target: 2, unit: '张', category: '经营发展' },
        { name: '普惠拓户', target: 1, unit: '户', category: '经营发展' }
      ]
    }

    return config[position] || []
  },
  loadSpecialUserConfig() {
    const defaultSpecialUsers = [
      {
        realName: '顾巧云',
        position: '客服经理',
        indicators: [
          { name: '闭环信用卡', target: 1, unit: '张', category: '经营发展' },
          { name: '柜台债', target: 2, unit: '个', category: '经营发展' },
          { name: '法人理财', target: 1, unit: '万元', category: '经营发展' }
        ]
      },
      {
        realName: '朱勇衡',
        position: '客服经理',
        indicators: [
          { name: '企微添客', target: 5, unit: '个', category: '经营发展' },
          { name: '有效商户', target: 1, unit: '户', category: '经营发展' },
          { name: '闭环信用卡', target: 1, unit: '张', category: '经营发展' },
          { name: '升金有余', target: 5, unit: '个', category: '经营发展' },
          { name: '兴农通', target: 1, unit: '个', category: '经营发展' }
        ]
      }
    ]

    try {
      const cachedSpecial = wx.getStorageSync('specialUserConfig')
      if (cachedSpecial && Array.isArray(cachedSpecial) && cachedSpecial.length > 0) {
        // 验证缓存数据的完整性
        const validUsers = cachedSpecial.filter(user => user.realName && user.position && Array.isArray(user.indicators))
        if (validUsers.length > 0) {
          this.setData({
            specialUserConfig: validUsers
          })
          console.log('加载缓存的特殊用户配置:', validUsers)
        } else {
          this.setData({
            specialUserConfig: defaultSpecialUsers
          })
          console.log('缓存数据无效，使用默认配置')
        }
      } else {
        this.setData({
          specialUserConfig: defaultSpecialUsers
        })
        console.log('无缓存，使用默认配置')
      }
    } catch (err) {
      console.error('加载特殊用户配置失败:', err)
      this.setData({
        specialUserConfig: defaultSpecialUsers
      })
    }
  },
  switchPosition(e) {
    const position = e.currentTarget.dataset.position
    this.setData({
      selectedPosition: position
    })
    this.loadIndicatorConfig()
  },
  onTargetChange(e) {
    const index = e.currentTarget.dataset.index
    const value = parseInt(e.detail.value) || 0

    this.setData({
      [`indicatorConfig[${index}].target`]: value
    })
  },
  saveIndicatorConfig() {
    const { selectedPosition, indicatorConfig } = this.data
    wx.setStorageSync(`taskConfig_${selectedPosition}`, indicatorConfig)

    wx.showToast({
      title: '保存成功',
      icon: 'success',
      duration: 2000
    })

    setTimeout(() => {
      wx.navigateBack()
    }, 1500)
  },
  addSpecialUser() {
    wx.navigateTo({
      url: '/pages/admin-special-user/index'
    })
  },
  editSpecialUser(e) {
    try {
      const index = e.currentTarget.dataset.index
      console.log('编辑特殊用户，索引:', index)

      const user = this.data.specialUserConfig[index]
      if (!user) {
        console.error('找不到用户数据，索引:', index)
        wx.showToast({
          title: '用户不存在',
          icon: 'none'
        })
        return
      }

      if (!user.realName || !user.position) {
        console.error('用户数据不完整:', user)
        wx.showToast({
          title: '用户数据不完整',
          icon: 'none'
        })
        return
      }

      console.log('跳转到编辑页面，用户:', user.realName, user.position)
      wx.navigateTo({
        url: `/pages/admin-special-user/index?realName=${user.realName}&position=${user.position}`
      })
    } catch (err) {
      console.error('编辑特殊用户失败:', err)
      wx.showToast({
        title: '操作失败',
        icon: 'none'
      })
    }
  },
  deleteSpecialUser(e) {
    const index = e.currentTarget.dataset.index

    wx.showModal({
      title: '提示',
      content: '确定要删除该用户的特殊配置吗？',
      success: (res) => {
        if (res.confirm) {
          const specialUserConfig = this.data.specialUserConfig.filter((_, i) => i !== index)
          this.setData({
            specialUserConfig
          })
          wx.setStorageSync('specialUserConfig', specialUserConfig)

          wx.showToast({
            title: '删除成功',
            icon: 'success'
          })
        }
      }
    })
  },
  resetToDefault() {
    wx.showModal({
      title: '重置配置',
      content: '确定要重置为默认的特殊用户配置吗？此操作将清除所有自定义配置。',
      success: (res) => {
        if (res.confirm) {
          try {
            wx.removeStorageSync('specialUserConfig')
            this.loadSpecialUserConfig()

            wx.showToast({
              title: '重置成功',
              icon: 'success'
            })
          } catch (err) {
            wx.showToast({
              title: '重置失败',
              icon: 'none'
            })
          }
        }
      }
    })
  }
})
