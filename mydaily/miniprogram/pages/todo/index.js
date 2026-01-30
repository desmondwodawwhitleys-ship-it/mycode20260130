﻿
const app = getApp()

Page({
  data: {
    activeTab: 'personal',
    showModal: false,
    canSubmit: false,
    newTodo: {
      title: '',
      description: '',
      dueTime: '',
      type: 'personal',
      visible: true,
      assignees: []
    },
    adminTodos: [],
    personalTodos: [
      {
        id: 1,
        title: '完成客户满意度调查',
        description: '调查本周客户满意度情况',
        dueTime: '今天 18:00',
        urgent: true,
        completed: false
      },
      {
        id: 2,
        title: '整理客户资料',
        description: '更新客户档案信息',
        dueTime: '明天 10:00',
        urgent: false,
        completed: true
      }
    ],
    teamTodos: [
      {
        id: 3,
        title: '团队会议准备',
        description: '准备下周一的团队例会材料',
        dueTime: '下周一 14:00',
        type: 'team',
        visible: true,
        completed: false,
        isAssignee: false,
        canEdit: true,
        assignees: [
          { id: 1, name: '张三', avatar: '/images/avatar.png' },
          { id: 2, name: '李四', avatar: '/images/avatar.png' }
        ]
      },
      {
        id: 4,
        title: '提交月度报表',
        description: '汇总本月业绩数据',
        dueTime: '本周五 17:00',
        type: 'team',
        visible: false,
        completed: true,
        isAssignee: true,
        canEdit: true,
        assignees: []
      }
    ],
    personalCount: 2,
    teamCount: 2,
    adminCount: 0
  },

  onLoad(options) {
    this.loadTodoList()
  },

  onShow() {
    this.loadTodoList()
  },

  onPullDownRefresh() {
    this.loadTodoList()
    wx.stopPullDownRefresh()
  },
  async loadTodoList() {
    try {
      const db = wx.cloud.database();
      const adminRes = await db.collection('todos')
        .orderBy('createTime', 'desc')
        .get();

      this.setData({
        adminTodos: adminRes.data,
        adminCount: adminRes.data.length
      });
    } catch (err) {
    }
    this.setData({
      personalTodos: this.data.personalTodos,
      teamTodos: this.data.teamTodos,
      personalCount: this.data.personalTodos.length,
      teamCount: this.data.teamTodos.length
    })
  },
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({
      activeTab: tab
    })
  },
  createTodo() {
    const today = new Date()
    const dueTime = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

    this.setData({
      showModal: true,
      newTodo: {
        title: '',
        description: '',
        dueTime: dueTime,
        type: this.data.activeTab,
        visible: true,
        assignees: []
      }
    })
  },
  closeModal() {
    this.setData({
      showModal: false,
      newTodo: {
        title: '',
        description: '',
        dueTime: '',
        type: 'personal',
        visible: true,
        assignees: []
      }
    })
  },
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    const updates = { newTodo: this.data.newTodo }
    updates.newTodo[field] = value
    this.setData(updates)
    this.checkCanSubmit()
  },
  onDateChange(e) {
    const updates = { newTodo: this.data.newTodo }
    updates.newTodo.dueTime = e.detail.value
    this.setData(updates)
  },
  selectType(e) {
    const type = e.currentTarget.dataset.type
    const updates = { newTodo: this.data.newTodo }
    updates.newTodo.type = type
    updates.newTodo.visible = type === 'team' ? false : true
    this.setData(updates)
  },
  toggleVisibility(e) {
    const visible = !this.data.newTodo.visible
    const updates = { newTodo: this.data.newTodo }
    updates.newTodo.visible = visible
    this.setData(updates)
  },
  checkCanSubmit() {
    const { newTodo } = this.data
    const hasTitle = newTodo.title && newTodo.title.trim().length > 0
    const hasDueTime = newTodo.dueTime && newTodo.dueTime.trim().length > 0

    let canSubmit = hasTitle && hasDueTime

    if (newTodo.type === 'team') {
      canSubmit = canSubmit && newTodo.assignees && newTodo.assignees.length > 0
    }

    this.setData({ canSubmit })
  },
  async selectAssignees() {
    const teamMembers = [
      { id: 1, name: '张三', avatar: '/images/avatar.png' },
      { id: 2, name: '李四', avatar: '/images/avatar.png' },
      { id: 3, name: '王五', avatar: '/images/avatar.png' },
      { id: 4, name: '赵六', avatar: '/images/avatar.png' },
      { id: 5, name: '孙七', avatar: '/images/avatar.png' }
    ]
    const selectedIds = this.data.newTodo.assignees.map(a => a.id)

    wx.showActionSheet({
      itemList: teamMembers.map(m => m.name),
      itemColor: '#000000',
      success: (res) => {
        if (!res.cancel) {
          const selectedIndex = res.tapIndex
          const selectedMember = teamMembers[selectedIndex]
          const isExist = this.data.newTodo.assignees.find(a => a.id === selectedMember.id)

          if (!isExist) {
            const updates = { newTodo: this.data.newTodo }
            updates.newTodo.assignees = [...this.data.newTodo.assignees, selectedMember]
            this.setData(updates)
            this.checkCanSubmit()
          }
        }
      }
    })
  },
  removeAssignee(e) {
    const id = e.currentTarget.dataset.id
    const assignees = this.data.newTodo.assignees.filter(a => a.id !== id)
    const updates = { newTodo: this.data.newTodo }
    updates.newTodo.assignees = assignees
    this.setData(updates)
    this.checkCanSubmit()
  },
  async submitTodo() {
    const { newTodo, activeTab } = this.data
    const { title, description, dueTime, type, visible, assignees } = newTodo

    wx.showLoading({
      title: '创建中...',
      mask: true
    })

    try {
      const db = wx.cloud.database()
      const addData = {
        title,
        description: description || '',
        due_time: new Date(dueTime),
        type,
        is_visible: visible,
        creator_id: wx.getStorageSync('userId'),
        create_time: new Date(),
        status: 0
      }

      const result = await db.collection('todo_items').add({
        data: addData
      })
      if (type === 'team' && assignees.length > 0) {
        for (const assignee of assignees) {
          await db.collection('todo_assignments').add({
            data: {
              todo_id: result._id,
              assignee_id: assignee.id,
              create_time: new Date()
            }
          })
        }
      }

      wx.hideLoading()

      wx.showToast({
        title: '创建成功',
        icon: 'success',
        duration: 2000
      })
      this.closeModal()
      this.loadTodoList()

    } catch (err) {
      wx.hideLoading()
      wx.showToast({
        title: '创建失败，请重试',
        icon: 'none',
        duration: 2000
      })
    }
  },
  async toggleComplete(e) {
    const id = e.currentTarget.dataset.id
    const tab = this.data.activeTab
    const todos = tab === 'personal' ? this.data.personalTodos : this.data.teamTodos

    const todo = todos.find(t => t.id === id)
    if (!todo) return

    const newStatus = !todo.completed

    try {
      const db = wx.cloud.database()
      await db.collection('todo_items').doc(id).update({
        data: {
          status: newStatus ? 1 : 0,
          completion_time: newStatus ? new Date() : null
        }
      })

      wx.showToast({
        title: newStatus ? '已完成' : '未完成',
        icon: 'success',
        duration: 1500
      })
      todo.completed = newStatus
      this.setData({ [tab === 'personal' ? 'personalTodos' : 'teamTodos']: todos })

    } catch (err) {
      wx.showToast({
        title: '操作失败',
        icon: 'none',
        duration: 2000
      })
    }
  },
  async confirmTodo(e) {
    const id = e.currentTarget.dataset.id

    try {
      const db = wx.cloud.database()
      await db.collection('todo_items').doc(id).update({
        data: {
          status: 2,
          confirmed: true,
          confirm_time: new Date()
        }
      })

      wx.showToast({
        title: '已确认',
        icon: 'success',
        duration: 2000
      })
      const todo = this.data.teamTodos.find(t => t.id === id)
      if (todo) {
        todo.completed = true
        todo.confirmed = true
        this.setData({ teamTodos: this.data.teamTodos })
      }

    } catch (err) {
      wx.showToast({
        title: '操作失败',
        icon: 'none',
        duration: 2000
      })
    }
  },
  editTodo(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/todo/detail?id=${id}`
    })
  },
  async deleteTodo(e) {
    const id = e.currentTarget.dataset.id
    const tab = this.data.activeTab
    const app = getApp()
    const userInfo = app.globalData.userInfo || {}

    wx.showModal({
      title: '提示',
      content: '确定要删除这个待办吗？',
      confirmColor: '#23A6C2',
      success: async (res) => {
        if (res.confirm) {
          try {
            const db = wx.cloud.database()
            const todoRes = await db.collection('todo_items').doc(id).get()
            const todo = todoRes.data[0]

            if (!todo) {
              wx.showToast({
                title: '待办事项不存在',
                icon: 'none',
                duration: 2000
              })
              this.loadTodoList()
              return
            }
            const isCreator = todo.creator_id === wx.getStorageSync('userId')
            const isAdmin = userInfo.role === 1

            if (!isCreator && !isAdmin) {
              wx.showToast({
                title: '只有创建者和管理员可以删除',
                icon: 'none',
                duration: 2000
              })
              return
            }
            await db.collection('todo_items').doc(id).remove()
            await db.collection('todo_assignments').where({
              todo_id: id
            }).remove()

            wx.showToast({
              title: '删除成功',
              icon: 'success',
              duration: 2000
            })
            const todos = tab === 'personal'
              ? this.data.personalTodos.filter(t => t.id !== id)
              : this.data.teamTodos.filter(t => t.id !== id)

            this.setData({
              [tab === 'personal' ? 'personalTodos' : 'teamTodos']: todos,
              [tab === 'personal' ? 'personalCount' : 'teamCount']: todos.length
            })

          } catch (err) {
            if (err.errMsg && err.errMsg.includes('permission')) {
              wx.showToast({
                title: '删除失败：没有权限删除该待办',
                icon: 'none',
                duration: 2000
              })
            } else if (err.errMsg && err.errMsg.includes('document not found')) {
              wx.showToast({
                title: '删除失败：待办已不存在',
                icon: 'none',
                duration: 2000
              })
            } else {
              wx.showToast({
                title: '删除失败：请稍后重试',
                icon: 'none',
                duration: 2000
              })
            }
            this.loadTodoList()
          }
        }
      }
    })
  },
  viewTodo(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/todo/detail?id=${id}`
    })
  }
})
