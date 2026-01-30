const db = wx.cloud.database();

Page({
  data: {
    employee: {},
    showEditModal: false,
    editForm: {},
    positions: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    roleLabels: ['员工', '管理员', '访客']
  },

  onLoad(options) {
    const { employee } = options;
    if (employee) {
      try {
        this.setData({
          employee: JSON.parse(decodeURIComponent(employee))
        });
      } catch (err) {
        console.error('解析员工数据失败:', err);
        wx.showToast({
          title: '数据加载失败',
          icon: 'none'
        });
      }
    } else {
      wx.showToast({
        title: '员工信息不存在',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    }
  },

  editEmployee() {
    this.setData({
      showEditModal: true,
      editForm: {
        ...this.data.employee
      }
    });
  },

  deleteEmployee() {
    wx.showModal({
      title: '确认删除',
      content: `确定要删除员工 ${this.data.employee.realName} 吗？`,
      confirmText: '删除',
      confirmColor: '#ff4d4f',
      success: async (res) => {
        if (res.confirm) {
          try {
            if (this.data.employee.isInDb) {
              await db.collection('users').doc(this.data.employee._id).remove();
            }

            wx.showToast({
              title: '删除成功',
              icon: 'success'
            });
            
            setTimeout(() => {
              wx.navigateBack();
            }, 1500);
          } catch (err) {
            console.error('删除员工失败:', err);
            wx.showToast({
              title: '删除失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  onRealNameInput(e) {
    this.setData({
      'editForm.realName': e.detail.value
    });
  },

  onPositionChange(e) {
    const position = this.data.positions[e.detail.value];
    this.setData({
      'editForm.position': position
    });
  },

  onRoleChange(e) {
    const role = e.detail.value;
    this.setData({
      'editForm.role': parseInt(role)
    });
  },

  async saveEmployee() {
    const { _id, realName, position, role } = this.data.editForm;
    
    if (!realName.trim()) {
      wx.showToast({
        title: '请输入员工姓名',
        icon: 'none'
      });
      return;
    }

    try {
      if (this.data.employee.isInDb) {
        await db.collection('users').doc(_id).update({
          data: {
            realName: realName.trim(),
            position: position,
            role: role
          }
        });
      }

      this.setData({
        'employee.realName': realName.trim(),
        'employee.position': position,
        'employee.role': role,
        showEditModal: false
      });

      wx.showToast({
        title: '更新成功',
        icon: 'success'
      });
    } catch (err) {
      console.error('更新员工失败:', err);
      wx.showToast({
        title: '更新失败',
        icon: 'none'
      });
    }
  },

  closeModal() {
    this.setData({
      showEditModal: false
    });
  }
});
