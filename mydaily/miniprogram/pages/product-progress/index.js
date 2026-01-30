Page({
  data: {
    timeRange: 'week',
    productProgress: [],
    showDetailModal: false,
    selectedProduct: null
  },

  onLoad() {
    this.loadProgress()
  },

  onShow() {
    this.loadProgress()
  },

  // 加载产品进度
  async loadProgress() {
    try {
      wx.showLoading({ title: '加载中...' })

      const res = await wx.cloud.callFunction({
        name: 'getTeamProgress',
        data: {
          timeRange: this.data.timeRange
        }
      })

      wx.hideLoading()

      if (res.result.code === 0) {
        this.setData({
          productProgress: res.result.data.products
        })
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('加载产品进度失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 切换时间维度
  switchPeriod(e) {
    const period = e.currentTarget.dataset.period
    if (period === this.data.timeRange) return

    this.setData({ timeRange: period })
    this.loadProgress()
  },

  // 显示详情
  showDetail(e) {
    const product = e.currentTarget.dataset.product
    this.setData({
      showDetailModal: true,
      selectedProduct: product
    })
  },

  // 隐藏详情弹窗
  hideDetailModal() {
    this.setData({
      showDetailModal: false,
      selectedProduct: null
    })
  }
})
