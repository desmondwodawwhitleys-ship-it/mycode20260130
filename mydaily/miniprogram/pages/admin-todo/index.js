﻿const db = wx.cloud.database();

Page({
  data: {
    newTodo: '',
    todoList: [],
    editingTodo: null
  },

  onLoad() {
    this.loadTodoList();
  },

  onShow() {
    this.loadTodoList();
  },

  async loadTodoList() {
    try {
      const res = await db.collection('todos')
        .orderBy('createTime', 'desc')
        .get();

      this.setData({ todoList: res.data });
    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  onTodoInput(e) {
    this.setData({
      newTodo: e.detail.value.trim()
    });
  },

  async addTodo() {
    const { newTodo } = this.data;
    const content = newTodo.trim();

    if (!content) {
      return;
    }

    wx.showLoading({
      title: '发布中...'
    });

    try {
      const app = getApp();
      const userInfo = app.globalData.userInfo || {};

      await db.collection('todos').add({
        data: {
          content,
          publisher: userInfo.realName || '管理员',
          publishTime: this.formatTime(new Date()),
          createTime: new Date().getTime()
        }
      });

      wx.hideLoading();
      wx.showToast({
        title: '发布成功',
        icon: 'success'
      });

      this.setData({ newTodo: '' });
      this.loadTodoList();

    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '发布失败',
        icon: 'none'
      });
    }
  },

  editTodo(e) {
    const todo = e.currentTarget.dataset.todo;
    wx.showModal({
      title: '编辑待办',
      content: todo.content,
      editable: true,
      placeholderText: '请输入新的内容',
      success: async (res) => {
        if (res.confirm && res.content) {
          const newContent = res.content.trim();
          if (newContent && newContent !== todo.content) {
            wx.showLoading({ title: '更新中...' });
            
            try {
              await db.collection('todos').doc(todo._id).update({
                data: {
                  content: newContent,
                  updateTime: new Date().getTime()
                }
              });

              wx.hideLoading();
              wx.showToast({ title: '更新成功', icon: 'success' });
              this.loadTodoList();
            } catch (err) {
              wx.hideLoading();
              wx.showToast({ title: '更新失败', icon: 'none' });
            }
          }
        }
      }
    });
  },

  deleteTodo(e) {
    const id = e.currentTarget.dataset.id;
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条待办事项吗？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '检查权限中...' });

          try {
            const todoRes = await db.collection('todos').doc(id).get();
            const todo = todoRes.data[0];

            if (!todo) {
              wx.hideLoading();
              wx.showToast({ title: '待办事项不存在', icon: 'none' });
              this.loadTodoList();
              return;
            }
            const isPublisher = todo.publisher === userInfo.realName;
            const isAdmin = userInfo.role === 1;

            if (!isPublisher && !isAdmin) {
              wx.hideLoading();
              wx.showToast({ title: '只有发布人和管理员可以删除', icon: 'none' });
              return;
            }
            wx.showLoading({ title: '删除中...' });
            await db.collection('todos').doc(id).remove();

            wx.hideLoading();
            wx.showToast({ title: '删除成功', icon: 'success' });
            this.loadTodoList();
          } catch (err) {
            wx.hideLoading();
            if (err.errMsg && err.errMsg.includes('permission')) {
              wx.showToast({ title: '删除失败：没有权限删除该待办', icon: 'none' });
            } else if (err.errMsg && err.errMsg.includes('document not found')) {
              wx.showToast({ title: '删除失败：待办已不存在', icon: 'none' });
            } else {
              wx.showToast({ title: '删除失败：请稍后重试', icon: 'none' });
            }

            this.loadTodoList();
          }
        }
      }
    });
  },

  formatTime(date) {
    const now = new Date();
    const diff = now - date;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}小时前`;
    } else if (minutes > 0) {
      return `${minutes}分钟前`;
    } else {
      return '刚刚';
    }
  }
});