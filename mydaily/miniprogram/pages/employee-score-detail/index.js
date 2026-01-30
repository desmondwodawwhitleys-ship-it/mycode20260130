﻿const db = wx.cloud.database();
const _ = db.command;
const util = require('../../utils/util.js');

Page({
  data: {
    employee: null,
    week: '',
    scoreDetails: null,
    currentScore: 0,
    isEditing: false,
    editedScore: 0,
    isEmployee: false,
    operationScores: {},
    managementScores: {
      attendance: 5,
      hygiene: 5,
      activity: 10
    },
    businessScore: 0,
    operationScore: 0,
    managementScore: 0,
    operationTotalScore: 0
  },

  onLoad(options) {
    const employee = JSON.parse(decodeURIComponent(options.employee));
    const week = options.week;
    const util = require('../../utils/util');
    const userInfo = util.getUserInfo();
    const isEmployee = userInfo && userInfo.role === 0;

    // 员工可以查看自己的评分，管理员可以查看所有人的评分
    if (isEmployee) {
      const isSelf = employee._id === userInfo._id || employee.id === userInfo._id;
      if (!isSelf) {
        wx.showModal({
          title: '权限提示',
          content: '只能查看自己的周明细',
          showCancel: false,
          confirmText: '返回',
          success: (res) => {
            if (res.confirm) {
              wx.navigateBack();
            }
          }
        });
        return;
      }
    }

    this.setData({
      employee,
      week,
      isEmployee
    });
    this.initScoreDetails();
  },
  async initScoreDetails() {
    const { employee, week } = this.data;
    this.initDefaultScores();
    try {
      wx.showLoading({ title: '加载中...' });
      const now = new Date();
      let weekStart, weekEnd;

      if (week === '本周') {
        const dayOfWeek = now.getDay();
        weekStart = new Date(now);
        weekStart.setDate(now.getDate() - dayOfWeek + 1);
        weekStart.setHours(0, 0, 0, 0);

        weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
      } else {
        const quarter = Math.floor(now.getMonth() / 3);
        const weekNumber = parseInt(week);

        const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
        weekStart = new Date(startOfQuarter);
        weekStart.setDate(weekStart.getDate() + (weekNumber - 1) * 7);
        weekStart.setHours(0, 0, 0, 0);

        weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
      }
      const formatDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const startDateStr = formatDate(weekStart);
      const endDateStr = formatDate(weekEnd);
      const recordsRes = await db.collection('grades')
        .where({
          userId: employee._id || employee.id,
          date: _.gte(startDateStr).and(_.lte(endDateStr))
        })
        .orderBy('updateTime', 'desc')
        .limit(1)
        .get();

      wx.hideLoading();

      if (recordsRes.data && recordsRes.data.length > 0) {
        const record = recordsRes.data[0];
        this.setData({
          scoreDetails: record,
          currentScore: record.totalScore || 0,
          editedScore: record.totalScore || 0,
          operationScores: record.operationScores || this.data.operationScores,
          managementScores: record.managementScores || this.data.managementScores,
          businessScore: record.businessScore || 0
        });
      } else if (employee.gradeDetails) {
        this.setData({
          scoreDetails: employee.gradeDetails,
          currentScore: employee.weeklyScore || 0,
          editedScore: employee.weeklyScore || 0,
          operationScores: employee.gradeDetails.operationScores || this.data.operationScores,
          managementScores: employee.gradeDetails.managementScores || this.data.managementScores,
          businessScore: employee.gradeDetails.businessScore || 0
        });
      } else {
        this.setData({
          currentScore: employee.weeklyScore || 0,
          editedScore: employee.weeklyScore || 0
        });
      }
      this.calculateTotalScore();
    } catch (err) {
      wx.hideLoading();
      this.setData({
        currentScore: employee.weeklyScore || 0,
        editedScore: employee.weeklyScore || 0
      });
      this.calculateTotalScore();
    }
  },
  initDefaultScores() {
    const { position } = this.data.employee;
    let operationScores = {};
    
    if (position === '客服经理') {
      operationScores = {
        cashError: 10,
        centralReturn: 20,
        remoteAuth: 20
      };
      this.setData({ operationTotalScore: 50 });
    } else if (position === '大堂经理') {
      operationScores = {
        appointmentRate: 15,
        migrationRate: 15,
        platformTouch: 10
      };
      this.setData({ operationTotalScore: 40 });
    } else {
      operationScores = {
        newCustomer: 10,
        customerVisit: 10,
        customerComplaint: 10
      };
      this.setData({ operationTotalScore: 30 });
    }
    
    this.setData({ operationScores });
  },
  toggleEditMode() {
    const isEditing = !this.data.isEditing;
    this.setData({
      isEditing,
      editedScore: isEditing ? this.data.currentScore : this.data.editedScore
    });
  },
  async saveScoreChanges() {
    const { employee, week, operationScores, managementScores, businessScore, totalScore } = this.data;

    try {
      wx.showLoading({ title: '保存中...' });
      const updateData = {
        totalScore,
        operationScores,
        managementScores,
        businessScore,
        updateTime: Date.now(),
        graderName: '葛亮',
        employeeId: employee._id
      };
      const now = new Date();
      const quarter = Math.floor(now.getMonth() / 3);
      const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
      startOfQuarter.setHours(0, 0, 0, 0);
      const firstWeekSunday = new Date(startOfQuarter);
      firstWeekSunday.setDate(firstWeekSunday.getDate() - firstWeekSunday.getDay());
      const weekStart = new Date(firstWeekSunday);
      weekStart.setDate(weekStart.getDate() + (parseInt(week) - 1) * 7 - 6);
      weekStart.setHours(0, 0, 0, 0);

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      const weekEndStr = util.formatDate(weekEnd);
      const queryResult = await db.collection('grades')
        .where({
          employeeId: employee._id,
          date: _.gte(util.formatDate(weekStart)).and(_.lte(weekEndStr))
        })
        .get();

      if (queryResult.data.length > 0) {
        await db.collection('grades').doc(queryResult.data[0]._id).update({
          data: updateData
        });
      } else {
        await db.collection('grades').add({
          data: {
            ...updateData,
            date: weekEndStr,
            createTime: Date.now(),
            week_number: parseInt(week)
          }
        });
      }

      // 保存评分后，调用 calculateScore 云函数计算总分并保存到 performance_records 表
      try {
        const weekNumber = parseInt(week);
        const calculateRes = await wx.cloud.callFunction({
          name: 'calculateScore',
          data: {
            userId: employee._id || employee.id,
            weekNumber: weekNumber
          }
        });

        if (calculateRes.result.code === 0) {
          console.log('评分计算成功：', calculateRes.result.data);
        } else {
          console.error('评分计算失败：', calculateRes.result.message);
          wx.showToast({
            title: '评分计算失败',
            icon: 'none',
            duration: 2000
          });
        }
      } catch (calcErr) {
        console.error('调用 calculateScore 云函数失败：', calcErr);
        wx.showToast({
          title: '评分计算失败',
          icon: 'none',
          duration: 2000
        });
      }

      this.setData({
        currentScore: totalScore,
        editedScore: totalScore,
        isEditing: false
      });

      wx.hideLoading();
      wx.showToast({
        title: '保存成功',
        icon: 'success',
        duration: 2000
      });

    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '保存失败',
        icon: 'none',
        duration: 3000
      });
    }
  },
  cancelEdit() {
    this.setData({
      isEditing: false,
      editedScore: this.data.currentScore,
      operationScores: this.data.scoreDetails ? this.data.scoreDetails.operationScores : this.data.operationScores,
      managementScores: this.data.scoreDetails ? this.data.scoreDetails.managementScores : this.data.managementScores,
      businessScore: this.data.scoreDetails ? this.data.scoreDetails.businessScore : 0
    });
    this.calculateTotalScore();
  },
  handleOperationScoreChange(e) {
    const { field, value } = e.detail;
    const operationScores = { ...this.data.operationScores };
    operationScores[field] = parseFloat(value) || 0;
    
    this.setData({ operationScores });
    this.calculateTotalScore();
  },
  handleManagementScoreChange(e) {
    const { field, value } = e.detail;
    const managementScores = { ...this.data.managementScores };
    managementScores[field] = parseFloat(value) || 0;
    
    this.setData({ managementScores });
    this.calculateTotalScore();
  },
  handleBusinessScoreChange(e) {
    const businessScore = parseFloat(e.detail.value) || 0;
    this.setData({ businessScore });
    this.calculateTotalScore();
  },
  calculateTotalScore() {
    const { operationScores, managementScores, businessScore, employee } = this.data;
    let operationScore = 0;
    const ops = operationScores;
    if (employee.position === '客服经理') {
      operationScore += (ops.cashError || 0) + (ops.centralReturn || 0) + (ops.remoteAuth || 0);
    } else if (employee.position === '大堂经理') {
      operationScore += (ops.appointmentRate || 0) + (ops.migrationRate || 0) + (ops.platformTouch || 0);
    } else {
      operationScore += (ops.newCustomer || 0) + (ops.customerVisit || 0) + (ops.customerComplaint || 0);
    }
    const managementScore = (managementScores.attendance || 0) +
                          (managementScores.hygiene || 0) +
                          (managementScores.activity || 0);
    const totalScore = operationScore + managementScore + businessScore;
    
    this.setData({
      operationScore,
      managementScore,
      editedScore: Math.round(totalScore * 100) / 100
    });
  },
  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
});