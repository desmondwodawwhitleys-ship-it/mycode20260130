Component({
  properties: {
    current: {
      type: Number,
      value: 0
    }
  },

  methods: {
    switchTab(e) {
      const index = parseInt(e.currentTarget.dataset.index);
      const pages = [
        '/pages/admin-home/index',
        '/pages/admin-grading/index',
        '/pages/admin-display/index',
        '/pages/admin-profile/index'
      ];
      
      this.triggerEvent('tabchange', { index });
      
      wx.redirectTo({
        url: pages[index]
      });
    }
  }
});