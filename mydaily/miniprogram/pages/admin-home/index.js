const db = wx.cloud.database();
const _ = db.command;
const util = require('../../utils/util.js');
const { HOURS, MINUTES, DEFAULT_PLAN_FORM, STORAGE_KEYS, WHITELIST_EMPLOYEES } = require('../../utils/constants.js');

Page({
  data: {
    userInfo: {},
    unreportedList: [],
    currentYear: new Date().getFullYear(),
    currentMonthNum: new Date().getMonth() + 1,
    currentMonth: '',
    monthDays: [],
    selectedDate: '',
    selectedDateTitle: '',
    selectedDatePlans: [],
    showModal: false,
    isEditMode: false,
    hours: HOURS,
    minutes: MINUTES,
    planForm: { ...DEFAULT_PLAN_FORM },
    todoList: []
  },

  onLoad() {
    this.loadUserInfo();
    this.loadUnreportedList();
    this.loadTodoList();
    this.initCalendar();
  },

  onShow() {
    this.loadUnreportedList();
    this.loadTodoList();
    this.loadDailyPlans();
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

  async loadUnreportedList() {
    try {
      const today = this.getTodayDate();
      const employeeList = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
        realName: name,
        position: WHITELIST_EMPLOYEES[name],
        role: 0,
        _id: `emp_${name}`
      }));
      const dbUsersRes = await db.collection('users')
        .where({
          realName: _.in(Object.keys(WHITELIST_EMPLOYEES))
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

      const reportRes = await db.collection('reports')
        .where({
          date: today,
          userId: _.in(validUserIds)
        })
        .get();

      const reportedUserIds = new Set(reportRes.data.map(r => r.userId));
      const unreported = employees.filter(emp => {
        if (emp._id.startsWith('emp_')) {
          return true;
        }
        return !reportedUserIds.has(emp._id);
      });

      this.setData({ unreportedList: unreported });

    } catch (err) {
    }
  },

  async loadTodayReportStatus() {
    const today = this.getTodayDate();
    this.setData({ selectedDate: today });
    await this.loadDateReportStatus(today);
  },

  async loadDateReportStatus(date) {
    try {
      const employeeList = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
        realName: name,
        position: WHITELIST_EMPLOYEES[name],
        role: 0,
        _id: `emp_${name}`
      }));
      const dbUsersRes = await db.collection('users')
        .where({
          realName: _.in(Object.keys(WHITELIST_EMPLOYEES))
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

      const reportRes = await db.collection('reports')
        .where({
          date,
          userId: _.in(validUserIds)
        })
        .get();

      const reportedUserIds = new Set(reportRes.data.map(r => r.userId));
      const reportedList = employees.filter(emp => {
        if (emp._id.startsWith('emp_')) {
          return false;
        }
        return reportedUserIds.has(emp._id);
      });

      const unreportList = employees.filter(emp => {
        if (emp._id.startsWith('emp_')) {
          return true;
        }
        return !reportedUserIds.has(emp._id);
      });

      this.setData({
        dateReportList: reportedList,
        dateUnreportList: unreportList
      });

    } catch (err) {
    }
  },
  initCalendar() {
    const today = new Date();
    this.setData({
      currentYear: today.getFullYear(),
      currentMonthNum: today.getMonth() + 1,
      currentMonth: `${today.getFullYear()}年${today.getMonth() + 1}月`
    });

    this.generateMonthDays(today.getFullYear(), today.getMonth() + 1);

    const todayDate = util.formatDate(today);
    this.setData({
      selectedDate: todayDate,
      selectedDateTitle: this.formatDateDisplay(today)
    });

    this.loadPlansForDay(todayDate);
  },

  generateMonthDays(year, month) {
    const monthDays = [];

    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const prevMonthDays = new Date(year, month - 1, 0).getDate();

    for (let i = firstDay - 1; i >= 0; i--) {
      const day = prevMonthDays - i;
      const date = new Date(year, month - 2, day);
      const dateStr = util.formatDate(date);
      monthDays.push({
        dateStr: dateStr,
        day: day,
        isToday: false,
        isCurrentMonth: false,
        hasPlan: false,
        planCount: 0,
        plans: []
      });
    }

    const today = new Date();
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month - 1, i);
      const dateStr = util.formatDate(date);
      const isToday = this.isToday(date);

      monthDays.push({
        dateStr: dateStr,
        day: i,
        isToday: isToday,
        isCurrentMonth: true,
        hasPlan: false,
        planCount: 0,
        plans: []
      });
    }

    const totalCells = 42;
    const remainingCells = totalCells - monthDays.length;
    for (let i = 1; i <= remainingCells; i++) {
      const date = new Date(year, month, i);
      const dateStr = util.formatDate(date);
      monthDays.push({
        dateStr: dateStr,
        day: i,
        isToday: false,
        isCurrentMonth: false,
        hasPlan: false,
        planCount: 0,
        plans: []
      });
    }

    this.setData({ monthDays });
  },

  changeMonth(e) {
    const direction = e.currentTarget.dataset.direction;
    let { currentYear, currentMonthNum } = this.data;

    if (direction === 'prev') {
      currentMonthNum--;
      if (currentMonthNum < 1) {
        currentMonthNum = 12;
        currentYear--;
      }
    } else {
      currentMonthNum++;
      if (currentMonthNum > 12) {
        currentMonthNum = 1;
        currentYear++;
      }
    }

    this.setData({
      currentYear,
      currentMonthNum,
      currentMonth: `${currentYear}年${currentMonthNum}月`
    });

    this.generateMonthDays(currentYear, currentMonthNum);
    this.loadDailyPlans();
  },

  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  formatDateDisplay(date) {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}月${day}日`;
  },

  isToday(date) {
    const today = new Date();
    return date.getFullYear() === today.getFullYear() &&
           date.getMonth() === today.getMonth() &&
           date.getDate() === today.getDate();
  },
  loadDailyPlans() {
    const plansFromStorage = util.getDailyPlans(STORAGE_KEYS.ADMIN_DAILY_PLANS);
    const today = util.formatDate(new Date());
    const currentMonth = this.data.currentMonth;

    const monthDays = this.data.monthDays.map(day => {
      const dayPlans = util.getPlansForDate(plansFromStorage, day.dateStr).filter(plan =>
        plan.date.startsWith(currentMonth.substring(0, 7))
      );
      return {
        ...day,
        hasPlan: dayPlans.length > 0,
        planCount: dayPlans.length,
        plans: dayPlans
      }
    });

    this.setData({ monthDays });
    this.loadPlansForDay(this.data.selectedDate);
  },
  loadPlansForDay(dateStr) {
    const plansFromStorage = util.getDailyPlans(STORAGE_KEYS.ADMIN_DAILY_PLANS);
    const dayPlans = util.getPlansForDate(plansFromStorage, dateStr);

    this.setData({
      selectedDatePlans: dayPlans
    });
  },
  selectDate(e) {
    const dateStr = e.currentTarget.dataset.date;
    const date = new Date(dateStr);

    this.setData({
      selectedDate: dateStr,
      selectedDateTitle: this.formatDateDisplay(date)
    });

    this.loadPlansForDay(dateStr);
  },
  addPlan() {
    this.setData({
      showModal: true,
      isEditMode: false,
      planForm: { ...DEFAULT_PLAN_FORM }
    });
  },
  editPlan(e) {
    const plan = e.currentTarget.dataset.plan;
    const startTime = plan.startTime || '08:00';
    const endTime = plan.endTime || '09:00';

    this.setData({
      showModal: true,
      isEditMode: true,
      planForm: {
        id: plan.id,
        title: plan.title,
        startTime: startTime,
        endTime: endTime,
        startPickerValue: this.parsePickerValue(startTime),
        endPickerValue: this.parsePickerValue(endTime),
        completed: plan.completed
      }
    });
  },
  onStartTimeChange(e) {
    const [hourIndex, minuteIndex] = e.detail.value;
    const startTime = `${this.data.hours[hourIndex]}:${this.data.minutes[minuteIndex]}`;
    const endTime = this.calculateEndTime(startTime);

    this.setData({
      'planForm.startTime': startTime,
      'planForm.startPickerValue': [hourIndex, minuteIndex],
      'planForm.endTime': endTime,
      'planForm.endPickerValue': this.parsePickerValue(endTime)
    });
  },
  onStartTimeColumnChange(e) {
    const { column, value } = e.detail;
    const pickerValue = [...this.data.planForm.startPickerValue];
    pickerValue[column] = value;

    const startTime = `${this.data.hours[pickerValue[0]]}:${this.data.minutes[pickerValue[1]]}`;
    const endTime = this.calculateEndTime(startTime);

    this.setData({
      'planForm.startTime': startTime,
      'planForm.startPickerValue': pickerValue,
      'planForm.endTime': endTime,
      'planForm.endPickerValue': this.parsePickerValue(endTime)
    });
  },
  onEndTimeChange(e) {
    const [hourIndex, minuteIndex] = e.detail.value;
    const endTime = `${this.data.hours[hourIndex]}:${this.data.minutes[minuteIndex]}`;

    this.setData({
      'planForm.endTime': endTime,
      'planForm.endPickerValue': [hourIndex, minuteIndex]
    });
  },
  onEndTimeColumnChange(e) {
    const { column, value } = e.detail;
    const pickerValue = [...this.data.planForm.endPickerValue];
    pickerValue[column] = value;

    const endTime = `${this.data.hours[pickerValue[0]]}:${this.data.minutes[pickerValue[1]]}`;

    this.setData({
      'planForm.endTime': endTime,
      'planForm.endPickerValue': pickerValue
    });
  },
  parsePickerValue(timeStr) {
    const [hours, minutes] = timeStr.split(':');
    const hourIndex = this.data.hours.indexOf(hours);
    const minuteIndex = this.data.minutes.indexOf(minutes);
    return [hourIndex, minuteIndex];
  },
  calculateEndTime(startTime) {
    const [hours, minutes] = startTime.split(':').map(Number);
    let endHours = hours + 1;
    let endMinutes = minutes;

    if (endHours >= 24) {
      endHours = endHours - 24;
    }

    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
  },
  onPlanTitleInput(e) {
    this.setData({
      'planForm.title': e.detail.value
    });
  },
  savePlan() {
    const { id, title, startTime, endTime, completed } = this.data.planForm;

    if (!title.trim()) {
      wx.showToast({
        title: '请输入计划内容',
        icon: 'none'
      });
      return;
    }

    if (this.data.isEditMode) {
      const plans = this.data.selectedDatePlans.map(plan => {
        if (plan.id === id) {
          return {
            ...plan,
            title: title.trim(),
            startTime: startTime,
            endTime: endTime
          }
        }
        return plan;
      });
      this.setData({ selectedDatePlans: plans });
      wx.showToast({
        title: '修改成功',
        icon: 'success'
      });
    } else {
      const newPlan = {
        id: `plan_${this.data.selectedDate}_${Date.now()}`,
        title: title.trim(),
        date: this.data.selectedDate,
        startTime: startTime,
        endTime: endTime,
        completed: false
      };
      this.setData({
        selectedDatePlans: [...this.data.selectedDatePlans, newPlan]
      });
      wx.showToast({
        title: '添加成功',
        icon: 'success'
      });
    }

    this.updateMonthDaysPlanStatus();
    this.closeModal();

    // 保存计划到本地存储（使用优化的缓存逻辑）
    util.updateDatePlans(STORAGE_KEYS.ADMIN_DAILY_PLANS, this.data.selectedDate, this.data.selectedDatePlans);
  },
  togglePlanStatus(e) {
    const id = e.currentTarget.dataset.id;
    const plans = this.data.selectedDatePlans.map(plan => {
      if (plan.id === id) {
        return { ...plan, completed: !plan.completed };
      }
      return plan;
    });

    this.setData({ selectedDatePlans: plans });
    this.updateMonthDaysPlanStatus();

    // 更新本地存储（使用优化的缓存逻辑）
    util.updateDatePlans(STORAGE_KEYS.ADMIN_DAILY_PLANS, this.data.selectedDate, plans);
  },
  deletePlan(e) {
    const id = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条计划吗？',
      success: (res) => {
        if (res.confirm) {
          const plans = this.data.selectedDatePlans.filter(plan => plan.id !== id);
          this.setData({ selectedDatePlans: plans });
          this.updateMonthDaysPlanStatus();

          // 更新本地存储（使用优化的缓存逻辑）
          util.updateDatePlans(STORAGE_KEYS.ADMIN_DAILY_PLANS, this.data.selectedDate, plans);

          wx.showToast({
            title: '删除成功',
            icon: 'success'
          });
        }
      }
    });
  },
  updateMonthDaysPlanStatus() {
    const selectedDatePlans = this.data.selectedDatePlans;
    const monthDays = this.data.monthDays.map(day => {
      if (day.dateStr === this.data.selectedDate) {
        return {
          ...day,
          hasPlan: selectedDatePlans.length > 0,
          planCount: selectedDatePlans.length,
          plans: selectedDatePlans
        };
      }
      return day;
    });

    this.setData({ monthDays });
  },
  closeModal() {
    this.setData({
      showModal: false,
      planForm: { ...DEFAULT_PLAN_FORM }
    });
  },
  stopPropagation() {
  },

  getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  onTabChange(e) {
    // 暂不实现底部导航切换
  },
  
  goToProductConfig() {
    wx.navigateTo({
      url: '/pages/admin-product-config/index'
    });
  },

  goToTaskConfig() {
    wx.navigateTo({
      url: '/pages/admin-task-config-new/index'
    });
  },
  
  goToPersonConfig() {
    wx.navigateTo({
      url: '/pages/admin-person-config/index'
    });
  },
  
  goToPerformanceDisplay() {
    wx.navigateTo({
      url: '/pages/admin-performance-display/index'
    });
  },

  goToProductProgress() {
    wx.navigateTo({
      url: '/pages/product-progress/index'
    });
  },


  async loadTodoList() {
    try {
      const res = await db.collection('todos')
        .orderBy('createTime', 'desc')
        .limit(3)
        .get();

      this.setData({ todoList: res.data });
    } catch (err) {
    }
  },

  goToTodo() {
    wx.navigateTo({
      url: '/pages/admin-todo/index'
    });
  },

  goToDebug() {
    wx.navigateTo({
      url: '/pages/check-time/index'
    });
  },

  goToComparison() {
    wx.navigateTo({
      url: '/pages/comparison-debug/index'
    });
  },

  goToPermissionGuide() {
    wx.navigateTo({
      url: '/pages/permission-guide/index'
    });
  },
  remindEmployee(e) {
    const employee = e.currentTarget.dataset.employee;
    const isNotLoggedIn = employee._id.startsWith('emp_');

    if (isNotLoggedIn) {
      wx.showModal({
        title: '员工未登录',
        content: `${employee.realName} 还未登录系统，无法发送提醒。\n\n请通知员工先使用微信登录小程序。`,
        confirmText: '知道了',
        showCancel: false
      });
      return;
    }

    wx.showModal({
      title: '提醒未填报',
      content: `确定要发送提醒给${employee.realName}吗？`,
      confirmText: '发送提醒',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: `已发送提醒给${employee.realName}`,
            icon: 'success',
            duration: 2000
          });
        }
      }
    });
  },
  async unbindAllEmployees() {
    const that = this;

    wx.showModal({
      title: '⚠️ 危险操作',
      content: '确定要清除所有员工的绑定关系吗？\n\n此操作将把所有用户重置为游客状态，需要重新绑定。',
      confirmText: '确认清除',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (!res.confirm) return;

        try {
          wx.showLoading({
            title: '清除中...',
            mask: true
          });
          const cloudRes = await wx.cloud.callFunction({
            name: 'unbindAllEmployees',
            data: {}
          });

          wx.hideLoading();

          if (cloudRes.result.code === 0) {
            const totalUpdated = cloudRes.result.data.totalUpdated;
            wx.showModal({
              title: '操作成功',
              content: `已清除所有员工绑定，共更新 ${totalUpdated} 个用户`,
              showCancel: false
            });
          } else {
            wx.showToast({
              title: cloudRes.result.message || '清除失败',
              icon: 'none',
              duration: 3000
            });
          }
        } catch (err) {
          wx.hideLoading();
          wx.showToast({
            title: '清除失败: ' + (err.message || err.errMsg),
            icon: 'none',
            duration: 3000
          });
        }
      }
    });
  },
  async recalculateAllScores() {
    const that = this;

    wx.showModal({
      title: '确认操作',
      content: '确定要重新计算本周所有员工的得分吗？',
      success: async (res) => {
        if (!res.confirm) return;

        try {
          wx.showLoading({
            title: '计算中...',
            mask: true
          });
          const now = new Date();
          const start = new Date(now.getFullYear(), 0, 1);
          const diff = now - start;
          const oneWeek = 1000 * 60 * 60 * 24 * 7;
          const weekNumber = Math.ceil((diff / oneWeek) + 1);
          const usersRes = await db.collection('users')
            .where({ role: 0 })
            .get();

          const employees = usersRes.data;
          let successCount = 0;
          let failCount = 0;
          for (const emp of employees) {
            try {
              await wx.cloud.callFunction({
                name: 'calculateScore',
                data: {
                  userId: emp._id,
                  weekNumber: weekNumber
                }
              });
              successCount++;
            } catch (err) {
              failCount++;
            }
          }

          wx.hideLoading();

          const message = `计算完成！\n成功: ${successCount}人\n失败: ${failCount}人`;
          wx.showModal({
            title: '计算结果',
            content: message,
            showCancel: false,
            success: () => {
              that.loadUnreportedList();
            }
          });

        } catch (err) {
          wx.hideLoading();
          wx.showToast({
            title: '计算失败',
            icon: 'none'
          });
        }
      }
    });
  }
});