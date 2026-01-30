Page({
  data: {
    agreed: false
  },

  onLoad(options) {
    wx.setNavigationBarTitle({
      title: '用户服务协议'
    })
  },

  onAgreeChange(e) {
    this.setData({
      agreed: e.detail.value
    })
  },

  handleAgree() {
    if (!this.data.agreed) {
      wx.showToast({
        title: '请先阅读并同意服务协议',
        icon: 'none'
      })
      return
    }

    // 保存同意状态
    wx.setStorageSync('agreedToTerms', true)
    wx.showToast({
      title: '已同意服务协议',
      icon: 'success'
    })

    // 返回上一页或跳转到首页
    setTimeout(() => {
      const pages = getCurrentPages()
      if (pages.length > 1) {
        wx.navigateBack()
      } else {
        wx.reLaunch({
          url: '/pages/employee-login/index'
        })
      }
    }, 1500)
  }
})
