
const app = getApp()
const util = require('../../utils/util')

Page({
  data: {
    activeTab: 'all',
    loading: true,
    weekNumber: 1,
    currentYear: new Date().getFullYear(),
    allRankings: [],
    positionRankings: {
      '客服经理': [],
      '大堂经理': [],
      '个人客户经理': [],
      '普惠客户经理': []
    },
    positions: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    currentUserId: null,
    currentUserName: null
  },

  onLoad(options) {
    this.loadCurrentUserInfo()
    this.calculateWeekNumber()
    this.loadRankingData()
  },
  loadCurrentUserInfo() {
    const util = require('../../utils/util')
    const userInfo = util.getUserInfo()
    if (userInfo) {
      this.setData({
        currentUserId: userInfo._id,
        currentUserName: userInfo.realName || userInfo.name
      })
    }
  },

  onShow() {
    this.loadRankingData()
  },

  onPullDownRefresh() {
    this.loadRankingData()
    wx.stopPullDownRefresh()
  },
  calculateWeekNumber() {
    const now = new Date()
    const start = new Date(now.getFullYear(), 0, 1)
    const diff = now - start
    const oneWeek = 1000 * 60 * 60 * 24 * 7
    const weekNumber = Math.ceil((diff / oneWeek) + 1)
    this.setData({ weekNumber })
  },
  async loadRankingData() {
    wx.showLoading({
      title: '加载中...'
    })

    try {
      const db = wx.cloud.database();
      const _ = db.command;
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      const diff = now - start;
      const oneWeek = 1000 * 60 * 60 * 24 * 7;
      const weekNumber = Math.ceil((diff / oneWeek) + 1);
      this.setData({ weekNumber });
      const usersRes = await db.collection('users')
        .where({ role: 0 })
        .get();

      const employees = usersRes.data;
      const performanceRes = await db.collection('performance_records')
        .where({ week_number: weekNumber })
        .get();
      const performanceScoreMap = {};
      performanceRes.data.forEach(record => {
        performanceScoreMap[record.user_id] = {
          totalScore: record.total_score || 0,
          operationScore: record.operation_score || 0,
          businessScore: record.business_score || 0,
          managementScore: record.management_score || 0
        };
      });
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - dayOfWeek + 1);
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);
      const gradesRes = await db.collection('grades')
        .where({
          date: _.and([_.gte(util.formatDate(new Date(startOfWeek))), _.lte(util.formatDate(new Date(endOfWeek)))])
        })
        .get();
      const gradeScoreMap = {};
      gradesRes.data.forEach(grade => {
        if (!gradeScoreMap[grade.employeeId]) {
          gradeScoreMap[grade.employeeId] = { sum: 0, count: 0 };
        }
        gradeScoreMap[grade.employeeId].sum += grade.totalScore || 0;
        gradeScoreMap[grade.employeeId].count++;
      });
      const defaultScores = {
        '客服经理': 70,
        '大堂经理': 60,
        '个人客户经理': 50,
        '普惠客户经理': 50
      };

      const allRankings = employees.map(emp => {
        let weeklyScore = performanceScoreMap[emp._id]?.totalScore;

        if (weeklyScore !== undefined && weeklyScore !== null) {
          weeklyScore = Math.round(weeklyScore * 100) / 100;
        } else {
          const gradeData = gradeScoreMap[emp._id];
          weeklyScore = gradeData
            ? Math.round((gradeData.sum / gradeData.count) * 100) / 100
            : defaultScores[emp.position] || 0;
        }

        return {
          user_id: emp._id,
          user: [{
            realName: emp.realName,
            name: emp.name,
            avatar: emp.avatar || '',
            position: emp.position
          }],
          total_score: weeklyScore,
          position: emp.position,
          rank: 0,
          performanceData: performanceScoreMap[emp._id],
          gradeData: gradeScoreMap[emp._id]
        };
      }).filter(emp => emp.user && emp.user[0] && (emp.user[0].realName || emp.user[0].name))
        .sort((a, b) => b.total_score - a.total_score);
      allRankings.forEach((item, index) => {
        item.rank = index + 1;
      });
      const positionRankings = {
        '客服经理': [],
        '大堂经理': [],
        '个人客户经理': [],
        '普惠客户经理': []
      };

      allRankings.forEach(item => {
        const position = item.position;
        if (position && positionRankings[position]) {
          positionRankings[position].push(item);
        }
      });

      this.setData({
        allRankings,
        positionRankings,
        loading: false
      });
    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }

    wx.hideLoading();
  },
  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({
      activeTab: tab
    })
  },
  switchPosition(e) {
    const position = e.currentTarget.dataset.position
    this.setData({
      activeTab: position
    })
  },
  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },
  isCurrentUser(userId) {
    return this.data.currentUserId === userId
  },
  async refreshRankings() {
    wx.showModal({
      title: '刷新排名',
      content: '确定要重新计算本周所有员工的得分吗？',
      success: async (res) => {
        if (res.confirm) {
          wx.showLoading({
            title: '刷新中...'
          });

          try {
            const db = wx.cloud.database();
            const usersRes = await db.collection('users').where({ role: 0 }).get();
            const employees = usersRes.data;
            const now = new Date();
            const start = new Date(now.getFullYear(), 0, 1);
            const diff = now - start;
            const oneWeek = 1000 * 60 * 60 * 24 * 7;
            const weekNumber = Math.ceil((diff / oneWeek) + 1);
            let successCount = 0;
            let failCount = 0;

            for (const employee of employees) {
              if (!employee.realName) continue;

              try {
                const result = await wx.cloud.callFunction({
                  name: 'calculateScore',
                  data: {
                    userId: employee._id,
                    weekNumber: weekNumber
                  }
                });
                successCount++;
              } catch (err) {
                failCount++;
              }
            }
            wx.hideLoading();
            wx.showToast({
              title: `刷新完成\n成功${successCount}个`,
              icon: 'success'
            });
            setTimeout(() => {
              this.loadRankingData();
            }, 1000);
          } catch (err) {
            wx.hideLoading();
            wx.showToast({
              title: '刷新失败',
              icon: 'none'
            });
          }
        }
      }
    });
  }
})
