const db = wx.cloud.database();
const _ = db.command;
const { WHITELIST_EMPLOYEES } = require('../../utils/constants.js');

Page({
  data: {
    chartType: 'bar', // bar 或 line
    viewType: 'team', // team 或 individual
    selectedEmployee: '',
    employees: [],
    weeks: [],
    performanceData: [],
    loading: true,
    showEmployeePicker: false
  },

  onLoad() {
    this.loadEmployees();
    this.loadPerformanceData();
  },

  async loadEmployees() {
    try {
      const employees = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
        name: name,
        position: WHITELIST_EMPLOYEES[name]
      }));

      this.setData({ employees });
    } catch (err) {
      console.error('加载员工失败:', err);
    }
  },

  async loadPerformanceData() {
    try {
      this.setData({ loading: true });
      
      const now = new Date();
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const weekNumber = Math.ceil((now - startOfYear) / (1000 * 60 * 60 * 24 * 7)) + 1;
      
      const weeks = [];
      for (let i = 1; i <= weekNumber; i++) {
        weeks.push(`第${i}周`);
      }
      
      let performanceData = [];
      
      if (this.data.viewType === 'team') {
        performanceData = await this.loadTeamPerformance(weeks.length);
      } else {
        performanceData = await this.loadIndividualPerformance(this.data.selectedEmployee, weeks.length);
      }
      
      this.setData({
        weeks,
        performanceData,
        loading: false
      });
    } catch (err) {
      console.error('加载业绩数据失败:', err);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  async loadTeamPerformance(weekCount) {
    try {
      const scores = [];
      
      for (let i = 1; i <= weekCount; i++) {
        try {
          const res = await wx.cloud.callFunction({
            name: 'getRanking',
            data: {
              weekNumber: i
            }
          });
          
          if (res.result && res.result.code === 0 && res.result.data.positionGroups) {
            let totalScore = 0;
            let count = 0;
            
            Object.values(res.result.data.positionGroups).forEach(group => {
              group.forEach(item => {
                totalScore += item.total_score || 0;
                count++;
              });
            });
            
            const avgScore = count > 0 ? Math.round((totalScore / count) * 100) / 100 : 0;
            scores.push(avgScore);
          } else {
            scores.push(0);
          }
        } catch (err) {
          scores.push(0);
        }
      }
      
      return scores;
    } catch (err) {
      console.error('加载团队业绩失败:', err);
      return [];
    }
  },

  async loadIndividualPerformance(employeeName, weekCount) {
    try {
      const scores = [];
      
      for (let i = 1; i <= weekCount; i++) {
        try {
          const res = await wx.cloud.callFunction({
            name: 'getRanking',
            data: {
              weekNumber: i
            }
          });
          
          if (res.result && res.result.code === 0 && res.result.data.positionGroups) {
            let employeeScore = 0;
            
            Object.values(res.result.data.positionGroups).forEach(group => {
              group.forEach(item => {
                if (item.user[0] && item.user[0].realName === employeeName) {
                  employeeScore = item.total_score || 0;
                }
              });
            });
            
            scores.push(employeeScore);
          } else {
            scores.push(0);
          }
        } catch (err) {
          scores.push(0);
        }
      }
      
      return scores;
    } catch (err) {
      console.error('加载个人业绩失败:', err);
      return [];
    }
  },

  switchChartType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ chartType: type });
  },

  switchViewType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ 
      viewType: type,
      selectedEmployee: type === 'individual' ? this.data.employees[0].name : ''
    });
    this.loadPerformanceData();
  },

  showEmployeePicker() {
    this.setData({ showEmployeePicker: true });
  },

  selectEmployee(e) {
    const index = e.detail.value;
    const employeeName = this.data.employees[index].name;
    this.setData({ 
      selectedEmployee: employeeName,
      showEmployeePicker: false
    });
    this.loadPerformanceData();
  },

  cancelEmployeePicker() {
    this.setData({ showEmployeePicker: false });
  }
});