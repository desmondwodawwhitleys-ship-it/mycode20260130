const db = wx.cloud.database();
const util = require('../../utils/util');

Page({
  data: {
    employeeId: '',
    currentDate: '',
    employeeInfo: {},
    operationScores: {},
    managementScores: {},
    businessScore: 0,
    operationScore: 0,
    operationTotalScore: 0,
    managementScore: 0,
    totalScore: 0
  },

  onLoad(options) {
    const { employeeId, date } = options;
    this.setData({
      employeeId,
      currentDate: date || this.getTodayDate()
    });
    this.loadEmployeeInfo();
    this.loadGradeData();
  },

  getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  async loadEmployeeInfo() {
    try {
      const res = await db.collection('users').doc(this.data.employeeId).get();
      this.setData({ employeeInfo: res.data });
      this.initDefaultScores();
    } catch (err) {
    }
  },

  async loadGradeData() {
    try {
      const res = await db.collection('grades')
        .where({
          employeeId: this.data.employeeId,
          date: this.data.currentDate
        })
        .get();

      if (res.data.length > 0) {
        const gradeData = res.data[0];
        this.setData({
          operationScores: gradeData.operationScores || {},
          managementScores: gradeData.managementScores || {},
          businessScore: gradeData.businessScore || 0
        });
        this.calculateTotalScore();
      } else {
      }
    } catch (err) {
    }
  },

  initDefaultScores() {
    const { position } = this.data.employeeInfo;
    let operationScores = {};
    let managementScores = {
      attendance: 5,
      hygiene: 5,
      activity: 10
    };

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

    this.setData({
      operationScores,
      managementScores
    });
    this.calculateTotalScore();
  },

  onSliderChange(e) {
    const { field, category } = e.currentTarget.dataset;
    const value = parseFloat(e.detail.value);
    
    if (category === 'operation') {
      this.setData({
        [`operationScores.${field}`]: value
      });
    } else if (category === 'management') {
      this.setData({
        [`managementScores.${field}`]: value
      });
    }
    
    this.calculateTotalScore();
  },

  onBusinessScoreInput(e) {
    this.setData({
      businessScore: parseFloat(e.detail.value) || 0
    });
  },

  onTotalScoreInput(e) {
    const totalScore = parseFloat(e.detail.value) || 0;
    this.setData({ totalScore });
  },

  calculateTotalScore() {
    const { operationScores, managementScores, businessScore } = this.data;
    let operationScore = 0;
    const ops = operationScores;
    if (ops.cashError !== undefined) {
      operationScore += ops.cashError + (ops.centralReturn || 0) + (ops.remoteAuth || 0);
    } else if (ops.appointmentRate !== undefined) {
      operationScore += ops.appointmentRate + (ops.migrationRate || 0) + (ops.platformTouch || 0);
    } else {
      operationScore += (ops.newCustomer || 0) + (ops.customerVisit || 0) + (ops.customerComplaint || 0);
    }
    const managementScore = (managementScores.attendance || 0) +
                          (managementScores.hygiene || 0) +
                          (managementScores.activity || 0);
    const totalScore = operationScore + businessScore + managementScore;

    this.setData({
      operationScore,
      managementScore,
      totalScore: Math.round(totalScore * 100) / 100
    });
  },

  async handleSave() {
    const { employeeId, currentDate, operationScores, managementScores, businessScore, totalScore } = this.data;

    try {
      wx.showLoading({
        title: '保存中...'
      });
      const userInfo = util.getUserInfo();
      if (!userInfo) {
        wx.hideLoading();
        wx.showToast({
          title: '获取管理员信息失败',
          icon: 'none'
        });
        return;
      }

      const graderOpenid = userInfo.openid || userInfo._openid;
      let graderName = '';
      if (userInfo.teamInfo && userInfo.teamInfo.name) {
        graderName = userInfo.teamInfo.name;
      } else {
        graderName = userInfo.realName || userInfo.name || '';
      }
      const year = new Date(currentDate).getFullYear()
      const firstDayOfYear = new Date(year, 0, 1)
      const dayOfWeek = firstDayOfYear.getDay()
      let firstMonday = new Date(year, 0, 1)
      if (dayOfWeek === 0) {
        firstMonday.setDate(2)
      } else if (dayOfWeek <= 4) {
        firstMonday.setDate(1 - (dayOfWeek - 1))
      } else {
        firstMonday.setDate(1 + (8 - dayOfWeek))
      }

      const dateObj = new Date(currentDate)
      const daysDiff = Math.floor((dateObj - firstMonday) / (1000 * 60 * 60 * 24))
      const weekNumber = Math.ceil(daysDiff / 7) + 1
      const existRes = await db.collection('grades')
        .where({
          employeeId,
          date: currentDate
        })
        .get();

      if (existRes.data.length > 0) {
        const existingGrade = existRes.data[0];
        const gradeData = {
          employeeId,
          date: currentDate,
          operationScores,
          managementScores,
          businessScore,
          totalScore: existingGrade.totalScore,
          graderOpenid,
          graderName,
          week_number: weekNumber,
          updateTime: new Date().getTime()
        };

        await db.collection('grades').doc(existRes.data[0]._id).update({
          data: gradeData
        });
      } else {
        const gradeData = {
          employeeId,
          date: currentDate,
          operationScores,
          managementScores,
          businessScore,
          totalScore,
          graderOpenid,
          graderName,
          week_number: weekNumber,
          updateTime: new Date().getTime()
        };

        await db.collection('grades').add({
          data: {
            ...gradeData,
            createTime: new Date().getTime()
          }
        });
      }
      try {
        const result = await wx.cloud.callFunction({
          name: 'calculateScore',
          data: {
            userId: employeeId,
            weekNumber: weekNumber
          }
        });
      } catch (calcErr) {
        wx.showModal({
          title: '提示',
          content: '打分已保存，但得分计算失败，请在管理员首页点击"计算得分"按钮',
          showCancel: false
        });
      }

      wx.hideLoading();
      wx.showToast({
        title: '保存成功',
        icon: 'success'
      });

      setTimeout(() => {
        wx.navigateBack();
      }, 1500);

    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      });
    }
  }
});