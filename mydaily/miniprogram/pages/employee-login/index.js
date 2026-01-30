const util = require('../../utils/util')

Page({
  data: {
    realName: '',
    password: '',
    isLoading: false,
    isBound: false,
    boundName: '',
    boundPosition: '',
    action: 'bind',
    useWechatAvatar: false,
    wechatAvatar: '',
    wechatName: '',
    devMode: false
  },

  onLoad(options) {
    this.waitForAppReady()
  },
  waitForAppReady() {
    const app = getApp()
    const checkInterval = setInterval(() => {
      if (app.globalData.appReady) {
        clearInterval(checkInterval)
        this.initializePage()
      } else {
      }
    }, 100)
    setTimeout(() => {
      clearInterval(checkInterval)
      this.initializePage()
    }, 3000)
  },
  initializePage() {
    const isVerified = util.isPasswordVerified()
    const userInfo = util.getUserInfo()

    if (isVerified && userInfo && userInfo.realName && userInfo.role !== 2) {
      const verifyTime = userInfo.verifyTime || 0
      const now = Date.now()
      const timeDiff = (now - verifyTime) / 1000 / 60

      if (timeDiff < 30) {
        this.jumpToHome()
        return
      }
    }
    this.checkBindStatus()
  },
  async checkBindStatus() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'loginWithPassword',
        data: {}
      })

      if (res.result.code === 0) {
        const user = res.result.data
        if (user.realName && user.realName !== '游客' && user.role !== 2) {
          this.setData({
            isBound: true,
            boundName: user.realName,
            boundPosition: user.position,
            action: 'login'
          })
        } else {
          this.setData({
            isBound: false,
            boundName: '',
            boundPosition: '',
            action: 'bind'
          })
        }
      }
    } catch (err) {
      console.error('检查绑定状态失败:', err)
    }
  },
  onNameInput(e) {
    this.setData({
      realName: e.detail.value
    })
  },
  onPasswordInput(e) {
    this.setData({
      password: e.detail.value
    })
  },
  onWechatAvatarChange(e) {
    this.setData({
      useWechatAvatar: e.detail.value
    })
  },
  onDevModeChange(e) {
    this.setData({
      devMode: e.detail.value
    })
    if (e.detail.value) {
      wx.showModal({
        title: '开发模式已开启',
        content: '在开发模式下可以直接切换员工身份，请注意保护生产数据！请使用后关闭此功能',
        showCancel: false
      })
    }
  },
  async handleBind() {
    const { realName, password, useWechatAvatar } = this.data

    if (!realName || !password) {
      util.showError('请输入姓名和密码')
      return
    }
    if (useWechatAvatar) {
      this.getWechatUserInfo()
      return
    }

    this.bindEmployee(realName, password, '', '')
  },
  getWechatUserInfo() {
    wx.getUserProfile({
      desc: '用于完善用户信息',
      success: (res) => {
        const wechatAvatar = res.userInfo.avatarUrl
        const wechatName = res.userInfo.nickName

        this.setData({
          wechatAvatar,
          wechatName
        })
        this.bindEmployee(this.data.realName, this.data.password, wechatAvatar, wechatName)
      },
      fail: (err) => {
        util.showError('获取微信信息失败')
      }
    })
  },
  async bindEmployee(realName, password, wechatAvatar, wechatName) {
    this.setData({ isLoading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'loginWithPassword',
        data: {
          action: 'bindEmployee',
          realName: realName,
          password: password,
          devMode: this.data.devMode
        }
      })

      this.setData({ isLoading: false })

      if (res.result.code === 0) {
        util.showSuccess(this.data.devMode ? '切换成功！已进入开发模式' : '绑定成功')
        const cloudUserData = res.result.data
        cloudUserData.passwordVerified = true
        cloudUserData.verifyTime = Date.now()
        if (wechatAvatar) {
          cloudUserData.avatar = wechatAvatar
          cloudUserData.name = wechatName
        }

        util.saveUserInfo(cloudUserData)
        setTimeout(() => {
          this.jumpToHome()
        }, 1500)
      } else if (res.result.code === -3) {
        wx.showModal({
          title: '提示',
          content: res.result.message + '\n\n如需切换员工身份，请开启"开发模式"选项',
          showCancel: false
        })
      } else {
        util.showError(res.result.message || '绑定失败')
      }
    } catch (err) {
      this.setData({ isLoading: false })
      util.showError('绑定失败，请重试')
    }
  },
  async handleLogin() {
    const { password } = this.data

    if (!password) {
      util.showError('请输入密码')
      return
    }

    this.setData({ isLoading: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'loginWithPassword',
        data: {
          action: 'loginWithPassword',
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
          this.jumpToHome()
        }, 1500)
      } else {
        util.showError(res.result.message || '登录失败')
      }
    } catch (err) {
      this.setData({ isLoading: false })
      util.showError('登录失败，请重试')
    }
  },
  async handleUnbind() {
    wx.showModal({
      title: '提示',
      content: '确定要解绑当前账号？解绑后需要重新验证身份',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '解绑中...' })
            const cloudRes = await wx.cloud.callFunction({
              name: 'unbindCurrentUser',
              data: {}
            })
            if (cloudRes.result.code === 0) {
              const oldName = cloudRes.result.data.oldName
              util.clearUserInfo()
              util.clearPasswordVerified()
              this.checkBindStatus()

              this.setData({
                realName: '',
                password: ''
              })
              wx.hideLoading()
              wx.showToast({
                title: '已解绑',
                icon: 'success'
              })
            } else {
              wx.hideLoading()
              util.showError(cloudRes.result.message || '解绑失败')
            }
          } catch (err) {
            wx.hideLoading()
            util.showError('解绑失败: ' + (err.errMsg || err.message))
          }
        }
      }
    })
  },
  jumpToHome() {
    const userInfo = util.getUserInfo()
    if (!userInfo) {
      wx.reLaunch({ url: '/pages/employee-login/index' })
      return
    }

    if (userInfo.role === 1) {
      wx.reLaunch({ url: '/pages/admin-home/index' })
    } else if (userInfo.role === 2) {
      wx.reLaunch({ url: '/pages/display/index' })
    } else {
      wx.switchTab({ url: '/pages/index/index' })
    }
  }
})
