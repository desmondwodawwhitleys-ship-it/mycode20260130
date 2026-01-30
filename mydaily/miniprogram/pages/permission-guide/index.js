Page({
  data: {
    envId: ''
  },

  onLoad() {
    const app = getApp()
    this.setData({ envId: app.globalData.env || 'cloud1-6g8gjajd5c698cea' })
  },

  goToCloudConsole() {
    const envId = this.data.envId
    wx.showModal({
      title: '跳转到云开发控制台',
      content: '将打开云开发控制台，请在浏览器中按照页面说明设置数据库权限',
      confirmText: '打开',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          const url = 'https://console.cloud.tencent.com/tcb?envId=' + envId
          wx.setClipboardData({
            data: url,
            success: () => {
              wx.showToast({
                title: '链接已复制，请在浏览器中打开',
                icon: 'success',
                duration: 2000
              })
            }
          })
        }
      }
    })
  },

  copyInstructions() {
    const instructions = '数据库权限设置说明：\n\n1. 打开云开发控制台\n   链接：https://\n\n2. 设置 performance_records 权限\n   - 找到 performance_records 集合\n   - 点击"权限设置"\n   - 选择"所有用户可读，仅创建者可写"\n   - 点击"保存"\n\n3. 设置 grades 权限\n   - 找到 grades 集合\n   - 点击"权限设置"\n   - 选择"所有用户可读，仅创建者可写"\n   - 点击"保存"\n\n4. 设置完成后，员工和游客就可以正常查看排名了';

    wx.setClipboardData({
      data: instructions,
      success: () => {
        wx.showToast({
          title: '说明已复制到剪贴板',
          icon: 'success'
        })
      }
    })
  }
})
