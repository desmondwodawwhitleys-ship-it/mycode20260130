const db = wx.cloud.database();
const _ = db.command;
const util = require('../../utils/util');

Page({
  data: {
    userInfo: {},
    monthGradesCount: 0,
    weekUnreportedCount: 0,
    totalEmployees: 0,
    teamAverageScore: 0
  },

  onLoad() {
    this.loadUserInfo();
    this.loadStats();
  },

  onShow() {
    this.loadStats();
  },

  async loadUserInfo() {
    try {
      const app = getApp();
      let userInfo = app.globalData?.userInfo;
      if (!userInfo) {
        const storedUserInfo = wx.getStorageSync('userInfo');
        if (storedUserInfo) {
          userInfo = storedUserInfo;
          if (!app.globalData) {
            app.globalData = {};
          }
          app.globalData.userInfo = userInfo;
        }
      }
      if (userInfo) {
        this.setData({ userInfo });
      } else {
        setTimeout(() => {
          wx.reLaunch({
            url: '/pages/employee-login/index'
          });
        }, 1000);
      }
    } catch (err) {
    }
  },

  async loadStats() {
    this.loadMonthGradesCount();
    this.loadWeekUnreportedCount();
    this.loadTotalEmployees();
    this.loadTeamAverageScore();
  },
  async loadMonthGradesCount() {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const res = await db.collection('grades')
        .where({
          createTime: _.gte(startOfMonth.getTime()).and(_.lte(endOfMonth.getTime()))
        })
        .count();

      this.setData({ monthGradesCount: res.total || 0 });

    } catch (err) {
    }
  },
  async loadWeekUnreportedCount() {
    try {
      const today = this.getTodayDate();
      const usersRes = await db.collection('users')
        .where({ role: 0 })
        .get();

      const employees = usersRes.data;
      const reportRes = await db.collection('reports')
        .where({ date: today })
        .get();

      const reportedUserIds = new Set(reportRes.data.map(r => r.userId));
      const unreportedCount = employees.filter(emp => !reportedUserIds.has(emp._id)).length;

      this.setData({ weekUnreportedCount: unreportedCount });

    } catch (err) {
    }
  },
  async loadTotalEmployees() {
    try {
      const res = await db.collection('users')
        .where({ role: 0 })
        .count();

      this.setData({ totalEmployees: res.total || 0 });

    } catch (err) {
    }
  },
  async loadTeamAverageScore() {
    try {
      const now = new Date();
      const sevenDaysAgo = new Date(now);
      sevenDaysAgo.setDate(now.getDate() - 7);
      sevenDaysAgo.setHours(0, 0, 0, 0);
      const gradesRes = await db.collection('grades')
        .where({
          date: _.gte(util.formatDate(sevenDaysAgo))
                 .and(_.lte(util.formatDate(now)))
        })
        .get();

      if (gradesRes.data.length === 0) {
        this.setData({ teamAverageScore: 0 });
        return;
      }
      let totalScore = 0;
      gradesRes.data.forEach(grade => {
        totalScore += grade.totalScore;
      });

      const average = Math.round((totalScore / gradesRes.data.length) * 100) / 100;
      this.setData({ teamAverageScore: average });

    } catch (err) {
    }
  },
  goToGrading() {
    wx.navigateTo({
      url: '/pages/admin-grading/index'
    });
  },

  goToDisplay() {
    wx.navigateTo({
      url: '/pages/admin-display/index'
    });
  },

  goToTaskConfig() {
    wx.navigateTo({
      url: '/pages/admin-task-config/index'
    });
  },

  goToDebug() {
    wx.navigateTo({
      url: '/pages/debug-score/index'
    });
  },
  logout() {
    wx.showToast({
      title: '准备退出登录',
      icon: 'none',
      duration: 1000
    });

    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      confirmColor: '#23A6C2',
      success: (res) => {
        if (res.confirm) {
          try {
            wx.removeStorageSync('userInfo');
          } catch (e) {
          }

          const app = getApp();
          if (app.globalData) {
            app.globalData.userInfo = null;
          }
          wx.reLaunch({
            url: '/pages/employee-login/index',
            success: () => {
            },
            fail: (err) => {
            }
          });
        }
      },
      fail: (err) => {
      }
    });
  },

  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
});