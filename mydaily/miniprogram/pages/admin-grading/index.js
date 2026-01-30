const db = wx.cloud.database();
const { WHITELIST_EMPLOYEES } = require('../../utils/constants.js');

Page({
  data: {
    selectedDate: '',
    today: '',
    customerService: [],
    lobbyManager: [],
    personalManager: [],
    puhuiManager: [],
    userInfo: null,
    managerAvgScore: 0,
    isManager: false
  },

  onLoad() {
    const today = this.getTodayDate();
    this.setData({
      selectedDate: today,
      today
    });
    this.checkPermission();
  },
  checkPermission() {
    const util = require('../../utils/util');
    const userInfo = util.getUserInfo();

    if (!userInfo) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      setTimeout(() => {
        wx.reLaunch({
          url: '/pages/employee-login/index'
        });
      }, 1500);
      return;
    }
    let isManager = false;
    let managerName = '';
    const teamMember = userInfo.teamInfo || {};
    const teamRole = teamMember.role || '';
    const dbRole = userInfo.role;
    if (teamRole === 'admin' || teamRole === 'manager') {
      isManager = true;
      managerName = teamMember.name;
    } else if (dbRole === 1) {
      isManager = true;
      managerName = userInfo.realName || userInfo.name;
    }

    if (!isManager) {
      wx.showToast({
        title: '仅管理者可以打分',
        icon: 'none',
        duration: 3000
      });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/display/index'
        });
      }, 2000);
      return;
    }
    this.setData({
      userInfo,
      isManager,
      managerName
    });
    if (isManager) {
      this.loadManagerAvgScore(managerName);
    }
    this.loadEmployees();
  },
  async loadManagerAvgScore(managerName) {
    try {
      const weekNumber = this.getCurrentWeekNumber();
      const gradingRes = await db.collection('grades')
        .where({
          graderName: managerName,
          week_number: weekNumber
        })
        .get();

      if (gradingRes.data.length > 0) {
        const avgScore = gradingRes.data.reduce((sum, grade) => sum + (grade.totalScore || 0), 0) / gradingRes.data.length;
        this.setData({
          managerAvgScore: Math.round(avgScore * 100) / 100
        });
      } else {
        this.setData({ managerAvgScore: 0 });
      }
    } catch (err) {
    }
  },
  getCurrentWeekNumber() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const diff = now - start;
    const oneWeek = 1000 * 60 * 60 * 24 * 7;
    return Math.ceil((diff / oneWeek) + 1);
  },

  getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  onDateChange(e) {
    this.setData({
      selectedDate: e.detail.value
    });
    this.loadEmployees();
  },

  async loadEmployees() {
    try {
      const employeeList = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
        realName: name,
        position: WHITELIST_EMPLOYEES[name],
        role: 0,
        _id: `emp_${name}`
      }));
      const dbUsersRes = await db.collection('users')
        .where({
          realName: db.command.in(Object.keys(WHITELIST_EMPLOYEES))
        })
        .get();
      const dbUserMap = new Map();
      dbUsersRes.data.forEach(user => {
        if (user.realName) {
          dbUserMap.set(user.realName, user);
        }
      });
      const employees = employeeList.map(emp => {
        const dbUser = dbUserMap.get(emp.realName);
        return {
          ...emp,
          _id: dbUser ? dbUser._id : emp._id,
          createTime: dbUser ? dbUser.createTime : Date.now()
        };
      });
      const validUserIds = employees
        .filter(emp => !emp._id.startsWith('emp_'))
        .map(emp => emp._id);

      const gradesRes = await db.collection('grades')
        .where({
          date: this.data.selectedDate,
          employeeId: db.command.in(validUserIds)
        })
        .get();

      const gradeMap = {};
      gradesRes.data.forEach(grade => {
        gradeMap[grade.employeeId] = grade;
      });
      const customerService = [];
      const lobbyManager = [];
      const personalManager = [];
      const puhuiManager = [];
      const defaultScores = {
        '客服经理': 70,
        '大堂经理': 60,
        '个人客户经理': 50,
        '普惠客户经理': 50
      };

      employees.forEach(emp => {
        const grade = gradeMap[emp._id];
        const defaultScore = defaultScores[emp.position] || 0;

        const employeeWithScore = {
          ...emp,
          businessScore: grade ? grade.businessScore : 0,
          totalScore: grade ? grade.totalScore : defaultScore
        };

        switch (emp.position) {
          case '客服经理':
            customerService.push(employeeWithScore);
            break;
          case '大堂经理':
            lobbyManager.push(employeeWithScore);
            break;
          case '个人客户经理':
            personalManager.push(employeeWithScore);
            break;
          case '普惠客户经理':
            puhuiManager.push(employeeWithScore);
            break;
        }
      });

      this.setData({
        customerService,
        lobbyManager,
        personalManager,
        puhuiManager
      });

    } catch (err) {
      wx.showToast({
        title: '加载失败：' + (err.errMsg || '请稍后重试'),
        icon: 'none',
        duration: 3000
      });
    }
  },

  goToGradeDetail(e) {
    const employee = e.currentTarget.dataset.employee;
    wx.navigateTo({
      url: `/pages/admin-grade-detail/index?employeeId=${employee._id}&date=${this.data.selectedDate}`
    });
  },

  goToDebug(e) {
    const employee = e.currentTarget.dataset.employee;
    wx.navigateTo({
      url: `/pages/debug-detail/index?employeeId=${employee._id}&date=${this.data.selectedDate}&employeeName=${employee.realName}`
    });
  }
});