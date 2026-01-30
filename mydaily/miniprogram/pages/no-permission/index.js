Page({
  data: {},

  onLoad: function (options) {
  },

  goBack: function () {
    wx.switchTab({
      url: '/pages/index/index'
    });
  }
});
