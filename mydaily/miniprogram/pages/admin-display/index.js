const db = wx.cloud.database();
const _ = db.command;
const { EMPLOYEE_NAMES, POSITION_GROUPS } = require('../../utils/constants.js');
const util = require('../../utils/util.js');

/**
 * 去重员工数据，保留每个 realName 最新的记录
 * @param {Array} users - 员工列表
 * @returns {Array} 去重后的员工列表
 */
function deduplicateUsers(users) {
  const uniqueUserMap = new Map();
  users.forEach(user => {
    const name = user.realName;
    if (!name) return;
    const existing = uniqueUserMap.get(name);
    if (!existing || user.createTime > existing.createTime) {
      uniqueUserMap.set(name, user);
    }
  });
  return Array.from(uniqueUserMap.values());
}

/**
 * 根据员工姓名获取职位
 * @param {String} name - 员工姓名
 * @returns {String} 职位
 */
function getEmployeePosition(name) {
  for (const [position, names] of Object.entries(POSITION_GROUPS)) {
    if (names.includes(name)) {
      return position;
    }
  }
  return '';
}

Page({
  data: {
    activeTab: 'employee',
    teamPeriod: 'week',
    employeeRankingPeriod: 'week',
    weekQueryMode: false,
    selectedWeek: '',
    weeks: [],
    showWeekRanking: false,
    employeeRankings: [],
    topProducts: [],
    teamProgress: []
  },

  onLoad() {
    this.loadEmployeeRankings();
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab });

    switch (tab) {
      case 'employee':
        this.loadEmployeeRankings();
        break;
      case 'product':
        this.loadTopProducts();
        break;
      case 'team':
        this.loadTeamProgress();
        break;
    }
  },

  switchPeriod(e) {
    const period = e.currentTarget.dataset.period;
    this.setData({ teamPeriod: period });
    this.loadTeamProgress();
  },
  changeEmployeeRankingPeriod(e) {
    const period = e.currentTarget.dataset.period;
    this.setData({ employeeRankingPeriod: period });
    this.loadEmployeeRankings();
  },
  getWeekRange() {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - dayOfWeek + 1);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    return { start: startOfWeek.getTime(), end: endOfWeek.getTime() };
  },
  getWeekCountInRange(dateRange) {
    const start = new Date(dateRange.start);
    const end = new Date(dateRange.end);
    const diffTime = end - start;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const weekCount = Math.ceil(diffDays / 7);

    return Math.max(weekCount, 1);
  },
  getMonthRange() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    startOfMonth.setHours(0, 0, 0, 0);

    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    endOfMonth.setHours(23, 59, 59, 999);

    return { start: startOfMonth.getTime(), end: endOfMonth.getTime() };
  },
  getQuarterRange() {
    const now = new Date();
    const quarter = Math.floor(now.getMonth() / 3);
    const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
    startOfQuarter.setHours(0, 0, 0, 0);
    
    const endOfQuarter = new Date(now.getFullYear(), quarter * 3 + 3, 0);
    endOfQuarter.setHours(23, 59, 59, 999);

    return { start: startOfQuarter, end: endOfQuarter };
  },
  calculateWeeks() {
    const { start, end } = this.getQuarterRange();
    const weeks = [];
    const current = new Date(start);
    current.setDate(current.getDate() - current.getDay());
    
    let quarterWeekNumber = 1;
    
    while (current <= end) {
      const weekStart = new Date(current);
      weekStart.setDate(weekStart.getDate() - 6);
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(current);
      weekEnd.setHours(23, 59, 59, 999);
      
      weeks.push({
        label: `${quarterWeekNumber}周`,
        value: quarterWeekNumber,
        start: weekStart,
        end: weekEnd
      });
      
      current.setDate(current.getDate() + 7);
      quarterWeekNumber++;
    }
    
    return weeks;
  },
  toggleWeekQuery() {
    const weekQueryMode = !this.data.weekQueryMode;
    
    if (weekQueryMode) {
      const weeks = this.calculateWeeks();
      this.setData({
        weekQueryMode,
        weeks,
        selectedWeek: '',
        showWeekRanking: false
      });
    } else {
      this.setData({ 
        weekQueryMode,
        showWeekRanking: false 
      });
      this.loadEmployeeRankings();
    }
  },
  selectWeek(e) {
    const weekNumber = e.currentTarget.dataset.week;
    this.setData({ selectedWeek: weekNumber });
    this.loadWeekRanking();
  },
  async loadWeekRanking() {
    const { selectedWeek, weeks } = this.data;
    if (!selectedWeek) return;

    try {
      const selectedWeekData = weeks.find(week => week.value === selectedWeek);
      if (!selectedWeekData) return;

      const { start, end } = selectedWeekData;
      const usersRes = await db.collection('users').where({ role: 0 }).get();
      const uniqueUsers = deduplicateUsers(usersRes.data);
      const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName));
      const missingEmployees = EMPLOYEE_NAMES.filter(name =>
        !employees.find(e => e.realName === name)
      );
      if (missingEmployees.length > 0) {
        missingEmployees.forEach(name => {
          const position = getEmployeePosition(name);

          employees.push({
            _id: `temp_${name}`,
            realName: name,
            position: position,
            role: 0,
            avatar: '',
            createTime: Date.now()
          });
        });
      }
      const defaultScores = {
        '客服经理': 70,
        '大堂经理': 60,
        '个人客户经理': 50,
        '普惠客户经理': 50
      };
      const startDateStr = util.formatDate(start);
      const endDateStr = util.formatDate(end);

      const gradesRes = await db.collection('grades')
        .where({
          date: _.and([_.gte(startDateStr), _.lte(endDateStr)]),
          employeeId: _.in(employeeIds)
        })
        .get();
      const gradeScoreMap = {};
      gradesRes.data.forEach(grade => {
        const gradeTime = grade.updateTime || grade.createTime || 0;
        const gradeId = grade.employeeId;

        if (!gradeScoreMap[gradeId]) {
          gradeScoreMap[gradeId] = {
            totalScore: grade.totalScore || 0,
            updateTime: gradeTime,
            details: grade
          };
        } else {
          const existingTime = gradeScoreMap[gradeId].updateTime || 0;
          if (gradeTime > existingTime) {
            gradeScoreMap[gradeId] = {
              totalScore: grade.totalScore || 0,
              updateTime: gradeTime,
              details: grade
            };
          }
        }
      });
      const rankings = employees.map(emp => {
        const gradeData = gradeScoreMap[emp._id];
        const weeklyScore = gradeData
          ? Math.round(gradeData.totalScore * 100) / 100
          : defaultScores[emp.position] || 0;
        
        return {
          ...emp,
          realName: emp.realName || emp.nickName || emp.name || '',
          weeklyScore,
          gradeDetails: gradeData ? gradeData.details : null
        };
      }).sort((a, b) => b.weeklyScore - a.weeklyScore);
      
      this.setData({ 
        employeeRankings: rankings,
        showWeekRanking: true 
      });
      
    } catch (err) {
      wx.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 3000
      });
    }
  },

  async loadEmployeeRankings() {
    const period = this.data.employeeRankingPeriod;

    try {
      if (period === 'week') {
        const now = new Date();
        const start = new Date(now.getFullYear(), 0, 1);
        const diff = now - start;
        const oneWeek = 1000 * 60 * 60 * 24 * 7;
        const weekNumber = Math.ceil((diff / oneWeek) + 1);
        const res = await wx.cloud.callFunction({
          name: 'getRanking',
          data: {
            weekNumber: weekNumber
          }
        });




        if (res.result.code !== 0) {
          throw new Error(res.result.message);
        }
        const { positionGroups } = res.result.data;
        const positions = ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'];
        let employeeRankings = [];

        for (const pos of positions) {
          if (positionGroups[pos] && positionGroups[pos].length > 0) {
            employeeRankings = employeeRankings.concat(positionGroups[pos].map(item => {
              const user = item.user[0];
              return {
                ...user,
                weeklyScore: item.total_score || 0
              };
            }));
          }
        }
        employeeRankings.sort((a, b) => b.weeklyScore - a.weeklyScore);
        this.setData({ employeeRankings: employeeRankings });
      } else if (period === 'month' || period === 'quarter') {
        await this.loadEmployeeRankingsByPeriod(period);
      }

    } catch (err) {
      wx.showToast({
        title: '使用降级方案',
        icon: 'none',
        duration: 1500
      });
      try {
        await this.loadEmployeeRankingsByPeriod(period);
      } catch (fallbackErr) {
        wx.showToast({
          title: '加载失败',
          icon: 'none',
          duration: 3000
        });
      }
    }
  },
  async loadEmployeeRankingsFallback() {
    await this.loadEmployeeRankingsByPeriod('week');
  },
  async loadEmployeeRankingsByPeriod(period) {
    try {
      const usersRes = await db.collection('users').where({ role: 0 }).get();
      const uniqueUsers = deduplicateUsers(usersRes.data);
      const employees = uniqueUsers.filter(emp => EMPLOYEE_NAMES.includes(emp.realName));
      const missingEmployees = EMPLOYEE_NAMES.filter(name =>
        !employees.find(e => e.realName === name)
      );
        if (missingEmployees.length > 0) {
          missingEmployees.forEach(name => {
            const position = getEmployeePosition(name);

            employees.push({
              _id: `temp_${name}`,
              realName: name,
              position: position,
              role: 0,
              avatar: '',
              createTime: Date.now()
            });
          });
        }

      const employeeIds = employees.map(emp => emp._id);
      const defaultScores = {
        '客服经理': 70,
        '大堂经理': 60,
        '个人客户经理': 50,
        '普惠客户经理': 50
      };
      const getWeekNumber = (date) => {
        const year = date.getFullYear();
        const firstDayOfYear = new Date(year, 0, 1);
        const dayOfWeek = firstDayOfYear.getDay();
        let firstMonday = new Date(year, 0, 1);
        if (dayOfWeek === 0) {
          firstMonday.setDate(2);
        } else if (dayOfWeek <= 4) {
          firstMonday.setDate(1 - (dayOfWeek - 1));
        } else {
          firstMonday.setDate(1 + (8 - dayOfWeek));
        }
        
        const daysDiff = Math.floor((date - firstMonday) / (1000 * 60 * 60 * 24));
        return Math.ceil(daysDiff / 7) + 1;
      };

      if (period === 'week') {
        const now = new Date();
        const dayOfWeek = now.getDay();
        const startOfWeek = new Date(now);
        let daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        startOfWeek.setDate(now.getDate() - daysToMonday);
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        const startDateStr = util.formatDate(startOfWeek);
        const endDateStr = util.formatDate(endOfWeek);
        const thisWeekGradesRes = await db.collection('grades')
          .where({
            date: _.and([_.gte(startDateStr), _.lte(endDateStr)]),
            employeeId: _.in(employeeIds)
          })
          .get();
        let gradesRes = thisWeekGradesRes;
        if (thisWeekGradesRes.data.length === 0) {
          const recentStart = new Date(now);
          recentStart.setDate(now.getDate() - 7);
          recentStart.setHours(0, 0, 0, 0);
          const recentEnd = new Date(now);
          recentEnd.setHours(23, 59, 59, 999);

          gradesRes = await db.collection('grades')
            .where({
              date: _.and([_.gte(util.formatDate(recentStart)), _.lte(util.formatDate(recentEnd))]),
              employeeId: _.in(employeeIds)
            })
            .get();
        }
        const gradeScoreMap = {};
        gradesRes.data.forEach(grade => {
          const gradeTime = grade.updateTime || grade.createTime || 0;
          const gradeId = grade.employeeId;

          if (!gradeScoreMap[gradeId] || gradeTime > gradeScoreMap[gradeId].updateTime) {
            gradeScoreMap[gradeId] = {
              totalScore: grade.totalScore || 0,
              updateTime: gradeTime
            };
          }
        });

        const rankings = employees.map(emp => {
          const gradeData = gradeScoreMap[emp._id];
          const weeklyScore = gradeData
            ? Math.round(gradeData.totalScore * 100) / 100
            : defaultScores[emp.position] || 0;

          return {
            ...emp,
            realName: emp.realName || emp.nickName || emp.name || '',
            weeklyScore
          };
        }).sort((a, b) => b.weeklyScore - a.weeklyScore);

        this.setData({ employeeRankings: rankings });
      } else if (period === 'month' || period === 'quarter') {
        const now = new Date();
        let startDate, endDate;

        if (period === 'month') {
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        } else {
          const quarter = Math.floor(now.getMonth() / 3);
          startDate = new Date(now.getFullYear(), quarter * 3, 1);
          endDate = new Date(now.getFullYear(), quarter * 3 + 3, 0);
        }
        const firstWeek = getWeekNumber(startDate);
        const lastWeek = getWeekNumber(endDate);
        const weeksToQuery = [];
        for (let week = firstWeek; week <= lastWeek; week++) {
          weeksToQuery.push(week);
        }
        const performanceRes = await db.collection('performance_records')
          .where({
            week_number: _.in(weeksToQuery)
          })
          .get();
        const scoreMap = {};
        performanceRes.data.forEach(record => {
          if (!scoreMap[record.user_id]) {
            scoreMap[record.user_id] = { totalScore: 0, count: 0 };
          }
          scoreMap[record.user_id].totalScore += record.total_score || 0;
          scoreMap[record.user_id].count++;
        });
        const weekCount = weeksToQuery.length;
        const rankings = employees.map(emp => {
          const scoreData = scoreMap[emp._id];
          const periodScore = scoreData ? Math.round((scoreData.totalScore / weekCount) * 100) / 100 : defaultScores[emp.position] || 0;

          return {
            ...emp,
            realName: emp.realName || emp.nickName || emp.name || '',
            weeklyScore: periodScore
          };
        }).sort((a, b) => b.weeklyScore - a.weeklyScore);

        this.setData({ employeeRankings: rankings });
      }

    } catch (err) {
      throw err;
    }
  },

  async loadAdminRankings() {
    try {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      const diff = now - start;
      const oneWeek = 1000 * 60 * 60 * 24 * 7;
      const weekNumber = Math.ceil((diff / oneWeek) + 1);
      const res = await wx.cloud.callFunction({
        name: 'getRanking',
        data: {
          weekNumber: weekNumber
        }
      });

      if (res.result.code !== 0) {
        wx.showToast({
          title: '加载失败',
          icon: 'none'
        });
        return;
      }
      const { managerScores } = res.result.data;
      const admins = [
        { name: '葛亮', position: '网点主任' },
        { name: '杨帆', position: '网点店长' },
        { name: '韩宇', position: '运营主管' },
        { name: '潘敏', position: '运营主管' }
      ];
      const rankings = admins.map(admin => ({
        realName: admin.name,
        position: admin.position,
        weeklyScore: managerScores[admin.name] || 0,
        _id: admin.name
      })).sort((a, b) => b.weeklyScore - a.weeklyScore);

      this.setData({ adminRankings: rankings });

      } catch (err) {
      wx.showToast({
        title: '云函数未部署，使用降级方案',
        icon: 'none',
        duration: 2000
      });
      try {
        await this.loadAdminRankingsFallback();
      } catch (fallbackErr) {
        wx.showToast({
          title: '加载失败: ' + (fallbackErr.errMsg || '请稍后重试'),
          icon: 'none',
          duration: 3000
        });
      }
    }
  },
  async loadAdminRankingsFallback() {
    try {
      const { start, end } = this.getWeekRange();
      const admins = [
        { name: '葛亮', position: '网点主任' },
        { name: '杨帆', position: '网点店长' },
        { name: '韩宇', position: '运营主管' },
        { name: '潘敏', position: '运营主管' }
      ];
      const usersRes = await db.collection('users').get();
      const allUsers = usersRes.data;
      const employeeIds = allUsers.filter(u => u.role === 0).map(u => u._id);
      const thisWeekGradesRes = await db.collection('grades')
        .where({
          date: _.and([_.gte(util.formatDate(new Date(start))), _.lte(util.formatDate(new Date(end)))]),
          employeeId: _.in(employeeIds)
        })
        .get();
      let gradesRes = thisWeekGradesRes;
      if (thisWeekGradesRes.data.length === 0) {
        const now = new Date();
        const recentStart = new Date(now);
        recentStart.setDate(now.getDate() - 7);
        recentStart.setHours(0, 0, 0, 0);
        const recentEnd = new Date(now);
        recentEnd.setHours(23, 59, 59, 999);

        gradesRes = await db.collection('grades')
          .where({
            date: _.and([_.gte(util.formatDate(recentStart)), _.lte(util.formatDate(recentEnd))]),
            employeeId: _.in(employeeIds)
          })
          .get();
      }
      const scoreMap = {};
      gradesRes.data.forEach(grade => {
        const user = allUsers.find(u => u._id === grade.employeeId);
        if (user && (user.realName || user.nickName)) {
          const userName = user.realName || user.nickName;
          if (!scoreMap[userName]) {
            scoreMap[userName] = { sum: 0, count: 0 };
          }
          scoreMap[userName].sum += grade.totalScore;
          scoreMap[userName].count++;
        }
      });
      const adminScores = {};
      admins.forEach(admin => {
        const gradingRecords = gradesRes.data.filter(g => g.graderName === admin.name);

        if (gradingRecords.length > 0) {
          const avgScore = gradingRecords.reduce((sum, grade) => sum + (grade.totalScore || 0), 0) / gradingRecords.length;
          adminScores[admin.name] = Math.round(avgScore * 100) / 100;
        } else {
          adminScores[admin.name] = 0;
        }
      });
      const rankings = admins.map(admin => ({
        realName: admin.name,
        position: admin.position,
        weeklyScore: adminScores[admin.name] || 0,
        _id: admin.name
      })).sort((a, b) => b.weeklyScore - a.weeklyScore);

      this.setData({ adminRankings: rankings });

    } catch (err) {
      throw err;
    }
  },

  async loadTopProducts() {
    try {
      const { start, end } = this.getWeekRange();
      const products = [
        { name: '企微添客', icon: '💬', field: 'addCustomer' },
        { name: '三方绑卡', icon: '💳', field: 'bindCard' },
        { name: '兴农通', icon: '🌾', field: 'xingnongtong' },
        { name: '升金有余', icon: '📈', field: 'upgrade' },
        { name: '闭环信用卡', icon: '💎', field: 'creditCard' },
        { name: '柜台债', icon: '🏦', field: 'counterBond' },
        { name: '法人理财', icon: '💰', field: 'legalFinance' },
        { name: '个人养老金', icon: '👴', field: 'pension' },
        { name: '有效商户', icon: '🏪', field: 'merchant' },
        { name: '社保卡', icon: '🆔', field: 'socialCard' },
        { name: '理财', icon: '📊', field: 'finance' },
        { name: '保险', icon: '🛡️', field: 'insurance' },
        { name: '信用贷款', icon: '💵', field: 'creditLoan' },
        { name: '对公开户', icon: '🏢', field: 'corporateAccount' },
        { name: '普惠拓户', icon: '📋', field: 'puhuiExpand' }
      ];
      const usersRes = await db.collection('users')
        .where({ role: 0 })
        .get();

      const users = usersRes.data;
      const topProducts = await Promise.all(products.map(async (product) => {
        const reportRes = await db.collection('reports')
          .where({
            userId: _.in(users.map(u => u._id)),
            createTime: _.gte(start).and(_.lte(end))
          })
          .get();

        const countMap = {};
        reportRes.data.forEach(report => {
          const user = users.find(u => u._id === report.userId);
          if (user && user.realName) {
            const value = report[product.field] || 0;
            if (!countMap[user.realName]) {
              countMap[user.realName] = 0;
            }
            countMap[user.realName] += value;
          }
        });

        let topEmployee = '';
        let maxCount = 0;
        Object.entries(countMap).forEach(([name, count]) => {
          if (count > maxCount) {
            maxCount = count;
            topEmployee = name;
          }
        });

        return {
          ...product,
          topEmployee,
          count: maxCount
        };
      }));

      this.setData({ topProducts });

    } catch (err) {
      wx.showToast({
        title: '加载失败: ' + (err.errMsg || '请稍后重试'),
        icon: 'none',
        duration: 3000
      });
    }
  },

  async loadTeamProgress() {
    try {
      let dateRange;
      switch (this.data.teamPeriod) {
        case 'week':
          dateRange = this.getWeekRange();
          break;
        case 'month':
          dateRange = this.getMonthRange();
          break;
        case 'quarter':
          dateRange = this.getQuarterRange();
          break;
      }
      const weekCount = this.getWeekCountInRange(dateRange);
      const indicatorFields = [
        { name: '企微添客', field: 'addCustomer' },
        { name: '三方绑卡', field: 'bindCard' },
        { name: '兴农通', field: 'xingnongtong' },
        { name: '升金有余', field: 'upgrade' },
        { name: '闭环信用卡', field: 'creditCard' },
        { name: '个人养老金', field: 'pension' },
        { name: '有效商户', field: 'validMerchant' },
        { name: '社保卡', field: 'socialCard' },
        { name: '柜台债', field: 'counterBond' },
        { name: '法人理财', field: 'legalFinance' },
        { name: '对公开户', field: 'corporateAccount' },
        { name: '普惠拓户', field: 'puhuiExpand' },
        { name: '个人理财', field: 'finance' },
        { name: '信用贷款', field: 'creditLoan' },
        { name: '保险', field: 'insurance' }
      ];
      const positionTaskConfig = {
        '客服经理': {
          addCustomer: 5,
          bindCard: 30,
          xingnongtong: 5,
          upgrade: 5,
          creditCard: 1,
          pension: 0,
          validMerchant: 0,
          socialCard: 0,
          counterBond: 0,
          legalFinance: 0,
          corporateAccount: 0,
          puhuiExpand: 0,
          finance: 0,
          creditLoan: 0,
          insurance: 0
        },
        '大堂经理': {
          addCustomer: 10,
          bindCard: 50,
          xingnongtong: 10,
          upgrade: 10,
          creditCard: 1,
          pension: 5,
          validMerchant: 1,
          socialCard: 1,
          counterBond: 0,
          legalFinance: 0,
          corporateAccount: 0,
          puhuiExpand: 0,
          finance: 0,
          creditLoan: 0,
          insurance: 0
        },
        '个人客户经理': {
          addCustomer: 5,
          bindCard: 0,
          xingnongtong: 0,
          upgrade: 0,
          creditCard: 2,
          pension: 0,
          validMerchant: 0,
          socialCard: 0,
          counterBond: 0,
          legalFinance: 0,
          corporateAccount: 0,
          puhuiExpand: 0,
          finance: 100,
          creditLoan: 1,
          insurance: 1
        },
        '普惠客户经理': {
          addCustomer: 5,
          bindCard: 0,
          xingnongtong: 0,
          upgrade: 0,
          creditCard: 2,
          pension: 0,
          validMerchant: 1,
          socialCard: 0,
          counterBond: 0,
          legalFinance: 0,
          corporateAccount: 2,
          puhuiExpand: 1,
          finance: 0,
          creditLoan: 0,
          insurance: 0
        },
        '顾巧云': {
          addCustomer: 0,
          bindCard: 0,
          xingnongtong: 0,
          upgrade: 0,
          creditCard: 1,
          pension: 0,
          validMerchant: 0,
          socialCard: 0,
          counterBond: 2,
          legalFinance: 1,
          corporateAccount: 0,
          puhuiExpand: 0,
          finance: 0,
          creditLoan: 0,
          insurance: 0
        },
        '朱勇衡': {
          addCustomer: 5,
          bindCard: 0,
          xingnongtong: 1,
          upgrade: 5,
          creditCard: 1,
          pension: 0,
          validMerchant: 1,
          socialCard: 0,
          counterBond: 0,
          legalFinance: 0,
          corporateAccount: 0,
          puhuiExpand: 0,
          finance: 0,
          creditLoan: 0,
          insurance: 0
        }
      };
      const reportRes = await db.collection('reports')
        .where({
          createTime: _.gte(dateRange.start).and(_.lte(dateRange.end))
        })
        .get();
      const allEmployees = [];
      const { employeeRankings } = this.data;

      if (employeeRankings && employeeRankings.length > 0) {
        employeeRankings.forEach(emp => {
          allEmployees.push({
            _id: emp._id,
            realName: emp.realName,
            position: emp.position,
            role: 0
          });
        });
      } else {
        try {
          const now = new Date();
          const start = new Date(now.getFullYear(), 0, 1);
          const diff = now - start;
          const oneWeek = 1000 * 60 * 60 * 24 * 7;
          const weekNumber = Math.ceil((diff / oneWeek) + 1);

          const res = await wx.cloud.callFunction({
            name: 'getRanking',
            data: {
              weekNumber: weekNumber
            }
          });

          if (res.result && res.result.code === 0) {
            const { positionGroups } = res.result.data;
            const positions = ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'];

            positions.forEach(pos => {
              if (positionGroups[pos] && positionGroups[pos].length > 0) {
                positionGroups[pos].forEach(item => {
                  const user = item.user[0];
                  allEmployees.push({
                    _id: user._id,
                    realName: user.realName,
                    position: user.position,
                    role: 0
                  });
                });
              }
            });
          }
        } catch (err) {
          const usersRes = await db.collection('users').where({ role: 0 }).get();
          const users = usersRes.data;
          users.forEach(user => {
            allEmployees.push({
              _id: user._id,
              realName: user.realName,
              position: user.position,
              role: 0
            });
          });
        }
      }

      const users = allEmployees;
      const userCount = users.length;
      const startTime = new Date(dateRange.start);
      const endTime = new Date(dateRange.end);
      const diffTime = endTime - startTime;
      const actualDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      const teamProgress = indicatorFields.map(indicator => {
        let completed = 0;
        reportRes.data.forEach(report => {
          const value = report[indicator.field] || 0;
          completed += value;
        });
        let totalTask = 0;
        const employeeTasks = [];
        users.forEach(user => {
          let weeklyTask = 0;
          let taskSource = 'position';
          
          // 优先使用特殊用户配置
          if (positionTaskConfig[user.realName]) {
            weeklyTask = positionTaskConfig[user.realName][indicator.field] || 0;
            taskSource = 'special';
          } else {
            // 否则使用岗位配置
            const position = user.position || '客服经理';
            const taskConfig = positionTaskConfig[position];
            weeklyTask = taskConfig ? (taskConfig[indicator.field] || 0) : 0;
          }
          
          totalTask += weeklyTask;
          employeeTasks.push({
            name: user.realName,
            position: user.position || '客服经理',
            task: weeklyTask,
            taskSource: taskSource
          });
        });
        const finalTask = Math.round(totalTask * (actualDays / 7));
        const progressPercent = finalTask > 0 ? (completed / finalTask) * 100 : 0;
        const progress = Math.round(progressPercent * 100) / 100;

        return {
          name: indicator.name,
          progress: `${completed}/${finalTask}`,
          progressPercent: Math.min(progressPercent, 100),
          totalTask: finalTask,
          completed: completed
        };
      }).filter(item => item.totalTask > 0);

      this.setData({ teamProgress });

    } catch (err) {
      wx.showToast({
        title: '加载失败: ' + (err.errMsg || '请稍后重试'),
        icon: 'none',
        duration: 3000
      });
    }
  },
  viewEmployeeDetails(e) {
    const { item, week } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/employee-score-detail/index?employee=${encodeURIComponent(JSON.stringify(item))}&week=${week}`
    });
  },

  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
});
