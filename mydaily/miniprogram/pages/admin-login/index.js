const util = require('../../utils/util')

Page({
  data: {
    password: '',
    isLoading: false,
    loginTime: null
  },

  onLoad(options) {
    this.waitForAppReady()
  },

  waitForAppReady() {
    const app = getApp()
    const checkInterval = setInterval(() => {
      if (app.globalData.appReady) {
        clearInterval(checkInterval)
        this.checkLoginStatus()
      }
    }, 100)
    setTimeout(() => {
      clearInterval(checkInterval)
      this.checkLoginStatus()
    }, 3000)
  },

  checkLoginStatus() {
    const userInfo = util.getUserInfo()
    if (userInfo && userInfo.role === 1) {
      const verifyTime = userInfo.verifyTime || 0
      const now = Date.now()
      const timeDiff = (now - verifyTime) / 1000 / 60

      // 30分钟内不需要重新登录
      if (timeDiff < 30) {
        this.jumpToAdminHome()
        return
      }
    }
  },

  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    })
  },

  async handleLogin() {
    const { password } = this.data

    if (!password) {
      util.showError('请输入管理员密码')
      return
    }

    this.setData({ isLoading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'loginWithPassword',
        data: {
          action: 'adminLogin',
          password: password
        }
      })

      this.setData({ isLoading: false })

      if (res.result.code === 0) {
        util.showSuccess('登录成功')
        const cloudUserData = res.result.data
        cloudUserData.passwordVerified = true
        cloudUserData.verifyTime = Date.now()
        util.saveUserInfo(cloudUserData)
        setTimeout(() => {
          this.jumpToAdminHome()
        }, 1500)
      } else {
        util.showError(res.result.message || '登录失败')
      }
    } catch (err) {
      this.setData({ isLoading: false })
      util.showError('登录失败，请重试')
    }
  },

  jumpToAdminHome() {
    wx.reLaunch({ url: '/pages/admin-home/index' })
  }
})
