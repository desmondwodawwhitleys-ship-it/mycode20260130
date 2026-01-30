﻿
const util = require('./utils/util')

App({
  onLaunch: async function () {
    this.globalData = {
      env: "cloud1-6g8gjajd5c698cea",
      appReady: false
    };
    if (!wx.cloud) {
      this.globalData.appReady = true;
      return;
    }

    try {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
      await this.checkUserLoginAndPosition();
    } catch (err) {
    } finally {
      this.globalData.appReady = true;
    }
  },
  async checkUserLoginAndPosition() {
    try {
      let userInfo = {
        nickName: '',
        avatarUrl: ''
      };

      try {
        // 移除已废弃的 wx.getUserInfo 调用
        // 用户信息在需要时通过 wx.getUserProfile 获取
      } catch (err) {
      }
      const loginRes = await wx.cloud.callFunction({
        name: 'loginWithPassword',
        data: {}
      });

      if (loginRes.result.code === 0) {
        const loggedInUser = loginRes.result.data;

        if ((!loggedInUser.avatar || loggedInUser.avatar === '') && userInfo.avatarUrl) {
          loggedInUser.avatar = userInfo.avatarUrl;
        }
        util.saveUserInfo(loggedInUser);
        util.clearPasswordVerified();
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        const currentPagePath = currentPage?.route || '';

        if (currentPagePath !== 'pages/employee-login/index') {
          wx.reLaunch({
            url: '/pages/employee-login/index'
          });
        } else {
        }
      }
    } catch (err) {
      wx.reLaunch({
        url: '/pages/employee-login/index'
      });
    }
  }
});
