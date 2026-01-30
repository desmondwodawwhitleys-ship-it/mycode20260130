const db = wx.cloud.database();
const _ = db.command;
const { WHITELIST_EMPLOYEES } = require('../../utils/constants.js');

Page({
  data: {
    employees: [],
    loading: true,
    showAddModal: false,
    newEmployee: {
      realName: '',
      position: '客服经理',
      role: 0
    },
    positions: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    roles: [
      { value: 0, label: '员工' },
      { value: 1, label: '管理员' },
      { value: 2, label: '访客' }
    ],
    roleLabels: ['员工', '管理员', '访客']
  },

  onLoad() {
    this.loadEmployees();
  },

  async loadEmployees() {
    try {
      this.setData({ loading: true });

      const employeeList = Object.keys(WHITELIST_EMPLOYEES).map(name => ({
        realName: name,
        position: WHITELIST_EMPLOYEES[name],
        role: 0,
        _id: `emp_${name}`
      }));

      const dbUsersRes = await db.collection('users')
        .where({ role: _.in([0, 1]) })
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
          role: dbUser ? dbUser.role : emp.role,
          createTime: dbUser ? dbUser.createTime : Date.now(),
          isInDb: !!dbUser
        };
      });

      this.setData({ employees, loading: false });
    } catch (err) {
      console.error('加载员工失败:', err);
      this.setData({ loading: false });
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
    }
  },

  showAddModal() {
    this.setData({
      showAddModal: true,
      newEmployee: {
        realName: '',
        position: '客服经理',
        role: 0
      }
    });
  },

  showEmployeeDetail(e) {
    const employee = e.currentTarget.dataset.employee;
    const employeeStr = encodeURIComponent(JSON.stringify(employee));
    wx.navigateTo({
      url: `/pages/admin-person-detail/index?employee=${employeeStr}`
    });
  },

  onRealNameInput(e) {
    this.setData({
      'newEmployee.realName': e.detail.value
    });
  },

  onPositionChange(e) {
    const position = this.data.positions[e.detail.value];
    this.setData({
      'newEmployee.position': position
    });
  },

  onRoleChange(e) {
    const role = e.detail.value;
    this.setData({
      'newEmployee.role': parseInt(role)
    });
  },

  async addEmployee() {
    const { realName, position, role } = this.data.newEmployee;
    
    if (!realName.trim()) {
      wx.showToast({
        title: '请输入员工姓名',
        icon: 'none'
      });
      return;
    }

    try {
      const existingEmployee = this.data.employees.find(emp => emp.realName === realName);
      if (existingEmployee) {
        wx.showToast({
          title: '员工已存在',
          icon: 'none'
        });
        return;
      }

      const newEmp = {
        realName: realName.trim(),
        position: position,
        role: role,
        createTime: Date.now()
      };

      const res = await db.collection('users').add({
        data: newEmp
      });

      newEmp._id = res._id;
      newEmp.isInDb = true;

      this.setData({
        employees: [...this.data.employees, newEmp],
        showAddModal: false
      });

      wx.showToast({
        title: '添加成功',
        icon: 'success'
      });
    } catch (err) {
      console.error('添加员工失败:', err);
      wx.showToast({
        title: '添加失败',
        icon: 'none'
      });
    }
  },

  closeModal() {
    this.setData({
      showAddModal: false
    });
  }
});