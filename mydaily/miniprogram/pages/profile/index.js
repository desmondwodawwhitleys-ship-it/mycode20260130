
const app = getApp()
const util = require('../../utils/util')

Page({
  data: {
    userInfo: null,
    currentWeek: '2026年第2周',
    weekScore: 91.2,
    operationScore: 25.6,
    businessScore: 45.6,
    managementScore: 20,
    stats: {
      submitCount: 8,
      totalScore: 543.5,
      avgScore: 67.9,
      highestRank: 1
    },
    statsItems: [],
    showTeamModal: false,
    memberName: '',
    memberPosition: '',
    secretKey: '',
    verifying: false
  },

  onLoad(options) {
    this.loadUserInfo()
    this.loadWeekScore()
    this.loadStats()
    this.initStatsItems()
  },

  onShow() {
    this.loadUserInfo()
    this.loadWeekScore()
    this.loadStats()
  },
  initStatsItems() {
    const { stats } = this.data
    this.setData({
      statsItems: [
        { label: '填报次数', value: `${stats.submitCount}次` },
        { label: '累计得分', value: `${stats.totalScore}分` },
        { label: '平均得分', value: `${stats.avgScore}分` },
        { label: '最高排名', value: `${stats.highestRank}名` }
      ]
    })
  },
  loadUserInfo() {
    const userInfo = util.getUserInfo()
    if (!userInfo) {
      wx.reLaunch({
        url: '/pages/employee-login/index'
      })
      return
    }
    this.setData({ userInfo })
  },
  loadWeekScore() {
    this.setData({
      weekScore: 91.2,
      operationScore: 25.6,
      businessScore: 45.6,
      managementScore: 20
    })
  },
  loadStats() {
    this.setData({
      stats: {
        submitCount: 8,
        totalScore: 543.5,
        avgScore: 67.9,
        highestRank: 1
      }
    })
    this.initStatsItems()
  },
  editAvatar() {
    const that = this
    wx.showActionSheet({
      itemList: ['使用微信头像', '从相册选择', '拍照'],
      success: function (res) {
        if (res.tapIndex === 0) {
          that.useWechatAvatar()
        } else if (res.tapIndex === 1) {
          that.chooseImageFromAlbum()
        } else if (res.tapIndex === 2) {
          that.takePhoto()
        }
      }
    })
  },
  async useWechatAvatar() {
    try {
      wx.showLoading({
        title: '获取中...',
        mask: true
      })
      const userInfoRes = await wx.getUserInfo({
        withCredentials: true
      })

      const wechatAvatarUrl = userInfoRes.userInfo.avatarUrl
      const db = wx.cloud.database()
      await db.collection('users').doc(this.data.userInfo._id).update({
        data: {
          avatar: wechatAvatarUrl
        }
      })
      const userInfo = this.data.userInfo
      userInfo.avatar = wechatAvatarUrl
      wx.setStorageSync('userInfo', userInfo)

      wx.hideLoading()

      wx.showToast({
        title: '头像更新成功',
        icon: 'success',
        duration: 2000
      })

      this.setData({
        'userInfo.avatar': wechatAvatarUrl
      })

    } catch (err) {
      wx.hideLoading()
      if (err.errMsg && err.errMsg.includes('getUserInfo:fail scope unauthorized')) {
        wx.showModal({
          title: '需要授权',
          content: '需要获取您的微信头像，请在设置中授权',
          confirmText: '去授权',
          success: (res) => {
            if (res.confirm) {
              wx.openSetting()
            }
          }
        })
      } else {
        wx.showToast({
          title: '获取头像失败，请重试',
          icon: 'none',
          duration: 2000
        })
      }
    }
  },
  chooseImageFromAlbum() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album'],
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0]
        this.uploadAvatar(tempFilePath)
      }
    })
  },
  takePhoto() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['camera'],
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0]
        this.uploadAvatar(tempFilePath)
      }
    })
  },
  async uploadAvatar(filePath) {
    try {
      wx.showLoading({
        title: '上传中...',
        mask: true
      })

      const cloudPath = `avatars/${new Date().getTime()}.jpg`
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: filePath
      })

      const fileID = uploadRes.fileID
      const db = wx.cloud.database()
      await db.collection('users').doc(this.data.userInfo._id).update({
        data: {
          avatar: fileID
        }
      })
      const userInfo = this.data.userInfo
      userInfo.avatar = fileID
      wx.setStorageSync('userInfo', userInfo)

      wx.hideLoading()

      wx.showToast({
        title: '头像更新成功',
        icon: 'success',
        duration: 2000
      })

      this.setData({
        'userInfo.avatar': fileID
      })

    } catch (err) {
      wx.hideLoading()
      wx.showToast({
        title: '上传失败，请重试',
        icon: 'none',
        duration: 2000
      })
    }
  },
  goToSettings() {
    wx.navigateTo({
      url: '/pages/settings/index'
    })
  },
  goToHelp() {
    wx.navigateTo({
      url: '/pages/help/index'
    })
  },
  goToAdminGrading() {
    wx.navigateTo({
      url: '/pages/admin-grading/index'
    })
  },
  goToAdminApproval() {
    wx.navigateTo({
      url: '/pages/admin-approval/index'
    })
  },
  logout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      confirmColor: '#23A6C2',
      success: (res) => {
        if (res.confirm) {
          util.clearUserInfo()
          util.clearPasswordVerified()
          wx.reLaunch({
            url: '/pages/employee-login/index'
          })
        }
      }
    })
  },
  showTeamLoginModal() {
    this.setData({
      showTeamModal: true,
      memberName: '',
      memberPosition: '',
      secretKey: ''
    })
  },

  hideTeamLoginModal() {
    this.setData({
      showTeamModal: false
    })
  },

  stopPropagation() {
  },

  onMemberNameInput(e) {
    this.setData({
      memberName: e.detail.value
    })
  },

  onMemberPositionInput(e) {
    this.setData({
      memberPosition: e.detail.value
    })
  },

  onSecretKeyInput(e) {
    this.setData({
      secretKey: e.detail.value
    })
  },
  async verifySecretKey() {
    const { memberName, memberPosition, secretKey } = this.data

    if (!memberName || !memberPosition || !secretKey) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none',
        duration: 2000
      })
      return
    }

    this.setData({ verifying: true })

    try {
      const res = await wx.cloud.callFunction({
        name: 'login',
        data: {
          action: 'verifySecretKey',
          secretKey: secretKey,
          memberData: {
            name: memberName,
            position: memberPosition,
            role: 'member'
          }
        }
      })

      if (res.result.code === 0) {
        wx.showToast({
          title: '验证成功，欢迎加入团队',
          icon: 'success',
          duration: 2000
        })
        const userInfo = util.getUserInfo()
        userInfo.isTeamMember = true
        userInfo.realName = memberName
        userInfo.position = memberPosition
        userInfo.role = 1
        userInfo.teamInfo = res.result.data
        util.saveUserInfo(userInfo)
        this.setData({
          showTeamModal: false,
          verifying: false,
          userInfo: userInfo
        })
        setTimeout(() => {
          this.onShow()
        }, 2000)
      } else {
        this.setData({ verifying: false })
        wx.showToast({
          title: '口令错误，请核对后重试',
          icon: 'none',
          duration: 2000
        })
      }
    } catch (err) {
      this.setData({ verifying: false })
      wx.showToast({
        title: '验证失败，请重试',
        icon: 'none',
        duration: 2000
      })
    }
  }
})
