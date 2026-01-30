Page({
  data: {
    showBackButton: true
  },

  onLoad(options) {
    if (options && options.fromLogin) {
      this.setData({ showBackButton: false });
    }
  },

  onBackTap() {
    wx.navigateBack();
  },

  onAgree() {
    wx.setStorageSync('privacyAgreed', true);
    wx.navigateBack();
  }
});