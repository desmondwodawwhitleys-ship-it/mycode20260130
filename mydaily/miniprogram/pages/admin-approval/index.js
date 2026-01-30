
const cloud = require('../../utils/cloud')
const util = require('../../utils/util')

Page({
  data: {
    activeTab: 'pending',
    requestList: [],
    pendingCount: 0,
    showRejectModal: false,
    rejectReason: '',
    currentRejectId: ''
  },

  onLoad(options) {
    this.loadRequests()
  },

  onShow() {
    this.loadRequests()
  },
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ activeTab: tab })
    this.loadRequests()
  },
  async loadRequests() {
    util.showLoading('加载中...')

    try {
      const db = wx.cloud.database()
      const { activeTab } = this.data

      let query = db.collection('role_change_logs')
        .orderBy('create_time', 'desc')
      if (activeTab === 'pending') {
        query = query.where({ status: 0 })
      } else if (activeTab === 'approved') {
        query = query.where({ status: 1 })
      } else if (activeTab === 'rejected') {
        query = query.where({ status: 2 })
      }

      const res = await query.get()
      const requestList = res.data.map(item => ({
        ...item,
        create_time: this.formatTime(item.create_time),
        approve_time: item.approve_time ? this.formatTime(item.approve_time) : ''
      }))
      let pendingCount = 0
      if (activeTab === 'pending') {
        pendingCount = requestList.length
      } else {
        const pendingRes = await db.collection('role_change_logs')
          .where({ status: 0 })
          .count()
        pendingCount = pendingRes.total || 0
      }

      this.setData({
        requestList,
        pendingCount
      })

      util.hideLoading()
    } catch (err) {
      util.hideLoading()
      util.showError('加载失败，请重试')
    }
  },
  formatTime(date) {
    if (!date) return ''

    const d = new Date(date)
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const hour = String(d.getHours()).padStart(2, '0')
    const minute = String(d.getMinutes()).padStart(2, '0')

    return `${year}-${month}-${day} ${hour}:${minute}`
  },
  async approveRequest(e) {
    const logId = e.currentTarget.dataset.id

    const confirmed = await util.showModal('确定要通过该角色变更申请吗？')
    if (!confirmed) return

    util.showLoading('审批中...')

    try {
      const res = await wx.cloud.callFunction({
        name: 'approveRoleChange',
        data: {
          logId: logId,
          status: 1
        }
      })

      util.hideLoading()

      if (res.result.code === 0) {
        util.showSuccess('审批通过')
        setTimeout(() => {
          this.loadRequests()
        }, 1500)
      } else {
        util.showError(res.result.message || '审批失败')
      }
    } catch (err) {
      util.hideLoading()
      util.showError('审批失败，请重试')
    }
  },
  rejectRequest(e) {
    const logId = e.currentTarget.dataset.id
    this.setData({
      showRejectModal: true,
      currentRejectId: logId,
      rejectReason: ''
    })
  },
  onRejectReasonInput(e) {
    this.setData({
      rejectReason: e.detail.value
    })
  },
  async confirmReject() {
    const { rejectReason, currentRejectId } = this.data

    if (!rejectReason.trim()) {
      util.showError('请输入拒绝理由')
      return
    }

    util.showLoading('审批中...')

    try {
      const res = await wx.cloud.callFunction({
        name: 'approveRoleChange',
        data: {
          logId: currentRejectId,
          status: 2,
          rejectReason: rejectReason
        }
      })

      util.hideLoading()

      if (res.result.code === 0) {
        util.showSuccess('已拒绝')
        this.setData({ showRejectModal: false })
        setTimeout(() => {
          this.loadRequests()
        }, 1500)
      } else {
        util.showError(res.result.message || '审批失败')
      }
    } catch (err) {
      util.hideLoading()
      util.showError('审批失败，请重试')
    }
  },
  closeRejectModal() {
    this.setData({
      showRejectModal: false,
      rejectReason: '',
      currentRejectId: ''
    })
  },
  stopPropagation() {}
})
