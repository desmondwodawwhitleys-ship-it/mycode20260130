
const app = getApp()
const util = require('../../utils/util.js')
const { HOURS, MINUTES, DEFAULT_PLAN_FORM, STORAGE_KEYS } = require('../../utils/constants.js')

Page({
  data: {
    userInfo: null,
    adminTodos: [],
    personalTodos: [],
    teamTodos: [],
    todosLoaded: false,
    currentMonth: '',
    currentYear: new Date().getFullYear(),
    currentMonthNum: new Date().getMonth() + 1,
    monthDays: [],
    selectedDate: '',
    selectedDateTitle: '',
    selectedDatePlans: [],
    showModal: false,
    isEditMode: false,
    hours: HOURS,
    minutes: MINUTES,
    planForm: { ...DEFAULT_PLAN_FORM }
  },

  onLoad(options) {
    this.initCalendar()
    this.loadUserInfo()
    this.loadTodoList()
    this.loadDailyPlans()
  },

  onShow() {
    this.loadUserInfo()
    this.loadTodoList()
    this.loadDailyPlans()
  },

  onPullDownRefresh() {
    this.loadTodoList()
    this.loadDailyPlans()
    wx.stopPullDownRefresh()
  },
  initCalendar() {
    const today = new Date()
    this.setData({
      currentYear: today.getFullYear(),
      currentMonthNum: today.getMonth() + 1,
      currentMonth: `${today.getFullYear()}年${today.getMonth() + 1}月`
    })
    
    this.generateMonthDays(today.getFullYear(), today.getMonth() + 1)
    const todayDate = util.formatDate(today)
    this.setData({
      selectedDate: todayDate,
      selectedDateTitle: this.formatDateDisplay(today)
    })
    
    this.loadPlansForDay(todayDate)
  },
  generateMonthDays(year, month) {
    const monthDays = []
    const firstDay = new Date(year, month - 1, 1).getDay()
    const daysInMonth = new Date(year, month, 0).getDate()
    const prevMonthDays = new Date(year, month - 1, 0).getDate()
    for (let i = firstDay - 1; i >= 0; i--) {
      const day = prevMonthDays - i
      const date = new Date(year, month - 2, day)
      const dateStr = util.formatDate(date)
      monthDays.push({
        dateStr: dateStr,
        day: day,
        isToday: false,
        isCurrentMonth: false,
        hasPlan: false,
        planCount: 0,
        plans: []
      })
    }
    const today = new Date()
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month - 1, i)
      const dateStr = util.formatDate(date)
      const isToday = util.isToday(date)
      
      monthDays.push({
        dateStr: dateStr,
        day: i,
        isToday: isToday,
        isCurrentMonth: true,
        hasPlan: false,
        planCount: 0,
        plans: []
      })
    }
    const totalCells = 42
    const remainingCells = totalCells - monthDays.length
    for (let i = 1; i <= remainingCells; i++) {
      const date = new Date(year, month, i)
      const dateStr = util.formatDate(date)
      monthDays.push({
        dateStr: dateStr,
        day: i,
        isToday: false,
        isCurrentMonth: false,
        hasPlan: false,
        planCount: 0,
        plans: []
      })
    }
    
    this.setData({ monthDays })
  },
  changeMonth(e) {
    const direction = e.currentTarget.dataset.direction
    let { currentYear, currentMonthNum } = this.data

    if (direction === 'prev') {
      currentMonthNum--
      if (currentMonthNum < 1) {
        currentMonthNum = 12
        currentYear--
      }
    } else {
      currentMonthNum++
      if (currentMonthNum > 12) {
        currentMonthNum = 1
        currentYear++
      }
    }
    
    this.setData({
      currentYear,
      currentMonthNum,
      currentMonth: `${currentYear}年${currentMonthNum}月`
    })
    
    this.generateMonthDays(currentYear, currentMonthNum)
    this.loadDailyPlans()
  },
  formatDateDisplay(date) {
    const month = date.getMonth() + 1
    const day = date.getDate()
    return `${month}月${day}日`
  },
  loadUserInfo() {
    const userInfo = util.getUserInfo()
    if (!userInfo) {
      wx.reLaunch({
        url: '/pages/employee-login/index'
      })
      return
    }
    this.setData({ userInfo })
  },
  async loadTodoList() {
    try {
      const db = wx.cloud.database();

      if (!this.data.userInfo || !this.data.userInfo._id) {
        this.setData({ todosLoaded: true });
        return;
      }

      const adminTodosRes = await db.collection('todos')
        .orderBy('createTime', 'desc')
        .limit(5)
        .get();

      const todoItemsRes = await db.collection('todo_items')
        .where({
          assignee_ids: db.command.elemMatch(db.command.eq(this.data.userInfo._id))
        })
        .orderBy('due_date', 'asc')
        .get();

      const todoItems = todoItemsRes.data;
      const personalTodos = todoItems.filter(item => item.type === 'personal');
      const teamTodos = todoItems.filter(item => item.type === 'team');

      this.setData({
        adminTodos: adminTodosRes.data,
        personalTodos: personalTodos,
        teamTodos: teamTodos,
        todosLoaded: true
      });
    } catch (err) {
      this.setData({
        todosLoaded: true
      });
    }
  },
  loadDailyPlans() {
    const plansFromStorage = util.getDailyPlans(STORAGE_KEYS.EMPLOYEE_DAILY_PLANS);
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
    const plansFromStorage = util.getDailyPlans(STORAGE_KEYS.EMPLOYEE_DAILY_PLANS);
    const dayPlans = util.getPlansForDate(plansFromStorage, dateStr);

    this.setData({
      selectedDatePlans: dayPlans
    });
  },
  selectDate(e) {
    const dateStr = e.currentTarget.dataset.date
    const date = new Date(dateStr)
    
    this.setData({
      selectedDate: dateStr,
      selectedDateTitle: this.formatDateDisplay(date)
    })
    
    this.loadPlansForDay(dateStr)
  },
  addPlan() {
    this.setData({
      showModal: true,
      isEditMode: false,
      planForm: { ...DEFAULT_PLAN_FORM }
    })
  },
  editPlan(e) {
    const plan = e.currentTarget.dataset.plan
    const startTime = plan.startTime || '08:00'
    const endTime = plan.endTime || '09:00'
    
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
    })
  },
  onStartTimeChange(e) {
    const [hourIndex, minuteIndex] = e.detail.value
    const startTime = `${this.data.hours[hourIndex]}:${this.data.minutes[minuteIndex]}`
    const endTime = this.calculateEndTime(startTime)
    
    this.setData({
      'planForm.startTime': startTime,
      'planForm.startPickerValue': [hourIndex, minuteIndex],
      'planForm.endTime': endTime,
      'planForm.endPickerValue': this.parsePickerValue(endTime)
    })
  },
  onStartTimeColumnChange(e) {
    const { column, value } = e.detail
    const pickerValue = [...this.data.planForm.startPickerValue]
    pickerValue[column] = value
    
    const startTime = `${this.data.hours[pickerValue[0]]}:${this.data.minutes[pickerValue[1]]}`
    const endTime = this.calculateEndTime(startTime)

    this.setData({
      'planForm.startTime': startTime,
      'planForm.startPickerValue': pickerValue,
      'planForm.endTime': endTime,
      'planForm.endPickerValue': this.parsePickerValue(endTime)
    })
  },
  onEndTimeChange(e) {
    const [hourIndex, minuteIndex] = e.detail.value
    const endTime = `${this.data.hours[hourIndex]}:${this.data.minutes[minuteIndex]}`

    this.setData({
      'planForm.endTime': endTime,
      'planForm.endPickerValue': [hourIndex, minuteIndex]
    })
  },
  onEndTimeColumnChange(e) {
    const { column, value } = e.detail
    const pickerValue = [...this.data.planForm.endPickerValue]
    pickerValue[column] = value

    const endTime = `${this.data.hours[pickerValue[0]]}:${this.data.minutes[pickerValue[1]]}`

    this.setData({
      'planForm.endTime': endTime,
      'planForm.endPickerValue': pickerValue
    })
  },
  parsePickerValue(timeStr) {
    const [hours, minutes] = timeStr.split(':')
    const hourIndex = this.data.hours.indexOf(hours)
    const minuteIndex = this.data.minutes.indexOf(minutes)
    return [hourIndex, minuteIndex]
  },
  calculateEndTime(startTime) {
    const [hours, minutes] = startTime.split(':').map(Number)
    let endHours = hours + 1
    let endMinutes = minutes
    if (endHours >= 24) {
      endHours = endHours - 24
    }
    
    return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`
  },
  onPlanTitleInput(e) {
    this.setData({
      'planForm.title': e.detail.value
    })
  },
  savePlan() {
    const { id, title, startTime, endTime, completed } = this.data.planForm
    
        if (!title.trim()) {
          wx.showToast({
            title: '请输入计划内容',
            icon: 'none'
          })
          return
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
        return plan
      })
      this.setData({ selectedDatePlans: plans })
      wx.showToast({
        title: '修改成功',
        icon: 'success'
      })
    } else {
      const newPlan = {
        id: `plan_${this.data.selectedDate}_${Date.now()}`,
        title: title.trim(),
        date: this.data.selectedDate,
        startTime: startTime,
        endTime: endTime,
        completed: false
      }
      this.setData({
        selectedDatePlans: [...this.data.selectedDatePlans, newPlan]
      })
      wx.showToast({
        title: '添加成功',
        icon: 'success'
      })
    }

    this.updateMonthDaysPlanStatus();
    this.closeModal();

    // 保存计划到本地存储（使用优化的缓存逻辑）
    util.updateDatePlans(STORAGE_KEYS.EMPLOYEE_DAILY_PLANS, this.data.selectedDate, this.data.selectedDatePlans);
  },
  togglePlanStatus(e) {
    const id = e.currentTarget.dataset.id
    const plans = this.data.selectedDatePlans.map(plan => {
      if (plan.id === id) {
        return { ...plan, completed: !plan.completed }
      }
      return plan
    })

    this.setData({ selectedDatePlans: plans });
    this.updateMonthDaysPlanStatus();

    // 更新本地存储（使用优化的缓存逻辑）
    util.updateDatePlans(STORAGE_KEYS.EMPLOYEE_DAILY_PLANS, this.data.selectedDate, plans);
  },
  deletePlan(e) {
    const id = e.currentTarget.dataset.id

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这条计划吗？',
      success: (res) => {
        if (res.confirm) {
          const plans = this.data.selectedDatePlans.filter(plan => plan.id !== id);
          this.setData({ selectedDatePlans: plans });
          this.updateMonthDaysPlanStatus();

          // 更新本地存储（使用优化的缓存逻辑）
          util.updateDatePlans(STORAGE_KEYS.EMPLOYEE_DAILY_PLANS, this.data.selectedDate, plans);

          wx.showToast({
            title: '删除成功',
            icon: 'success'
          })
        }
      }
    })
  },
  updateMonthDaysPlanStatus() {
    const selectedDatePlans = this.data.selectedDatePlans
    const monthDays = this.data.monthDays.map(day => {
      if (day.dateStr === this.data.selectedDate) {
        return {
          ...day,
          hasPlan: selectedDatePlans.length > 0,
          planCount: selectedDatePlans.length,
          plans: selectedDatePlans
        }
      }
      return day
    })
    
    this.setData({ monthDays })
  },
  closeModal() {
    this.setData({
      showModal: false,
      planForm: { ...DEFAULT_PLAN_FORM }
    })
  },
  stopPropagation() {
  },
  goToTodo() {
    wx.navigateTo({
      url: '/pages/todo/index'
    })
  },
  goToRanking() {
    wx.navigateTo({
      url: '/pages/ranking/index'
    })
  },
  goToProfile() {
    wx.switchTab({
      url: '/pages/profile/index'
    })
  },
  switchTodoTab(e) {
    const tab = e.currentTarget.dataset.tab;
    // 暂不实现Tab切换
  }
})
