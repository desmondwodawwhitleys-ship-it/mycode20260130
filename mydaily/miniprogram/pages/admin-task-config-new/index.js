const db = wx.cloud.database()
const _ = db.command
const { EMPLOYEE_NAMES, POSITION_GROUPS } = require('../../utils/constants.js')

Page({
  data: {
    positions: ['客服经理', '大堂经理', '个人客户经理', '普惠客户经理'],
    selectedPosition: '客服经理',
    positionTasks: [],
    employeeTasks: [],
    products: [],
    productOptions: [],
    employees: [],
    employeeNames: [],
    showModal: false,
    isEditing: false,
    currentTask: null,
    formData: {
      config_type: 'position',
      position: '',
      positionIndex: 0,
      employee_id: '',
      employeeIndex: 0,
      employee_name: '',
      product_code: '',
      productIndex: 0,
      product_name: '',
      product_unit: '',
      target_value: '',
      score_weight: '',
      is_active: true
    }
  },

  onLoad() {
    this.loadProducts()
    this.loadEmployees()
    this.loadTasks()
  },

  onShow() {
    this.loadTasks()
  },

  // 加载产品列表
  async loadProducts() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'manageProduct',
        data: {
          action: 'list',
          is_active: true
        }
      })

      if (res.result.code === 0) {
        const products = res.result.data
        const productOptions = products.map(p => p.name)
        this.setData({
          products,
          productOptions
        })
      }
    } catch (err) {
      console.error('加载产品列表失败:', err)
    }
  },

  // 加载员工列表
  loadEmployees() {
    const employees = Object.keys(EMPLOYEE_NAMES).map(name => ({
      name,
      position: EMPLOYEE_NAMES[name]
    }))

    const employeeNames = employees.map(e => e.name)

    this.setData({
      employees,
      employeeNames
    })
  },

  // 加载任务配置
  async loadTasks() {
    try {
      wx.showLoading({ title: '加载中...' })

      // 加载岗位级任务
      const positionRes = await wx.cloud.callFunction({
        name: 'manageTask',
        data: {
          action: 'list',
          position: this.data.selectedPosition
        }
      })

      // 获取岗位任务数据
      const positionTasksList = (positionRes.result && positionRes.result.data) ? positionRes.result.data : []

      // 加载该岗位下的员工级任务
      const employeeNames = Object.entries(POSITION_GROUPS)
        .filter(([pos, names]) => pos === this.data.selectedPosition)
        .map(([pos, names]) => names)[0] || []

      if (employeeNames.length > 0) {
        const usersRes = await db.collection('users')
          .where({
            realName: _.in(employeeNames),
            role: 0
          })
          .get()

        const userIds = usersRes.data.map(u => u._id)

        if (userIds.length > 0) {
          const employeeRes = await db.collection('task_config')
            .where({
              employee_id: _.in(userIds),
              is_active: true
            })
            .get()

          // 添加员工姓名
          const employeeTasks = (employeeRes.data || []).map(task => {
            const user = usersRes.data.find(u => u._id === task.employee_id)
            return {
              ...task,
              employee_name: user ? user.realName : '未知员工',
              unit: this.getProductUnit(task.product_code)
            }
          })

          const positionTasks = positionTasksList.map(task => ({
            ...task,
            unit: this.getProductUnit(task.product_code)
          }))

          this.setData({
            positionTasks,
            employeeTasks
          })
        } else {
          this.setData({
            positionTasks: positionTasksList.map(task => ({
              ...task,
              unit: this.getProductUnit(task.product_code)
            })),
            employeeTasks: []
          })
        }
      } else {
        this.setData({
          positionTasks: positionTasksList.map(task => ({
            ...task,
            unit: this.getProductUnit(task.product_code)
          })),
          employeeTasks: []
        })
      }

      wx.hideLoading()
    } catch (err) {
      wx.hideLoading()
      console.error('加载任务配置失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 获取产品单位
  getProductUnit(productCode) {
    const product = this.data.products.find(p => p.code === productCode)
    return product ? product.unit : ''
  },

  // 选择岗位
  selectPosition(e) {
    const position = e.currentTarget.dataset.position
    this.setData({ selectedPosition: position })
    this.loadTasks()
  },

  // 显示新增弹窗
  showAddModal() {
    this.setData({
      showModal: true,
      isEditing: false,
      currentTask: null,
      formData: {
        config_type: 'position',
        position: this.data.selectedPosition,
        positionIndex: this.data.positions.indexOf(this.data.selectedPosition),
        employee_id: '',
        employeeIndex: 0,
        employee_name: '',
        product_code: '',
        productIndex: 0,
        product_name: '',
        product_unit: '',
        target_value: '',
        score_weight: '',
        is_active: true
      }
    })
  },

  // 编辑任务
  onEdit(e) {
    const task = e.currentTarget.dataset.task
    const productIndex = this.data.products.findIndex(p => p.code === task.product_code)

    this.setData({
      showModal: true,
      isEditing: true,
      currentTask: task,
      formData: {
        config_type: task.config_level === 'employee' ? 'employee' : 'position',
        position: task.position || '',
        positionIndex: this.data.positions.indexOf(task.position || '') >= 0
          ? this.data.positions.indexOf(task.position || '')
          : 0,
        employee_id: task.employee_id || '',
        employeeIndex: this.data.employeeNames.indexOf(task.employee_name || '') >= 0
          ? this.data.employeeNames.indexOf(task.employee_name || '')
          : 0,
        employee_name: task.employee_name || '',
        product_code: task.product_code,
        productIndex: productIndex >= 0 ? productIndex : 0,
        product_name: task.product_name,
        product_unit: this.getProductUnit(task.product_code),
        target_value: task.target_value,
        score_weight: task.score_weight,
        is_active: task.is_active
      }
    })
  },

  // 启用/禁用任务
  async onToggleActive(e) {
    const task = e.currentTarget.dataset.task
    const newStatus = !task.is_active

    try {
      wx.showLoading({ title: '更新中...' })

      const res = await wx.cloud.callFunction({
        name: 'manageTask',
        data: {
          action: 'update',
          taskId: task._id,
          taskData: {
            is_active: newStatus
          }
        }
      })

      wx.hideLoading()

      if (res.result.code === 0) {
        wx.showToast({
          title: newStatus ? '已启用' : '已禁用',
          icon: 'success'
        })
        this.loadTasks()
      } else {
        wx.showToast({
          title: res.result.message || '操作失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('更新任务失败:', err)
      wx.showToast({
        title: '操作失败',
        icon: 'none'
      })
    }
  },

  // 删除任务
  onDelete(e) {
    const task = e.currentTarget.dataset.task

    wx.showModal({
      title: '确认删除',
      content: `确定要删除"${task.product_name}"的任务配置吗？`,
      success: async (res) => {
        if (res.confirm) {
          await this.deleteTask(task._id)
        }
      }
    })
  },

  // 执行删除
  async deleteTask(taskId) {
    try {
      wx.showLoading({ title: '删除中...' })

      const res = await wx.cloud.callFunction({
        name: 'manageTask',
        data: {
          action: 'delete',
          taskId
        }
      })

      wx.hideLoading()

      if (res.result.code === 0) {
        wx.showToast({
          title: '删除成功',
          icon: 'success'
        })
        this.loadTasks()
      } else {
        wx.showToast({
          title: res.result.message || '删除失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('删除任务失败:', err)
      wx.showToast({
        title: '删除失败',
        icon: 'none'
      })
    }
  },

  // 选择配置类型
  selectConfigType(e) {
    const type = e.currentTarget.dataset.type
    this.setData({
      'formData.config_type': type
    })
  },

  // 岗位选择
  onPositionPickerChange(e) {
    const index = parseInt(e.detail.value)
    const position = this.data.positions[index]

    this.setData({
      'formData.position': position,
      'formData.positionIndex': index
    })
  },

  // 员工选择
  onEmployeePickerChange(e) {
    const index = parseInt(e.detail.value)
    const employeeName = this.data.employeeNames[index]
    const employee = this.data.employees.find(e => e.name === employeeName)

    // 获取员工ID
    db.collection('users')
      .where({
        realName: employeeName,
        role: 0
      })
      .get()
      .then(res => {
        if (res.data.length > 0) {
          this.setData({
            'formData.employee_id': res.data[0]._id,
            'formData.employee_name': employeeName,
            'formData.employeeIndex': index
          })
        }
      })
  },

  // 产品选择
  onProductPickerChange(e) {
    const index = parseInt(e.detail.value)
    const product = this.data.products[index]

    this.setData({
      'formData.product_code': product.code,
      'formData.productIndex': index,
      'formData.product_name': product.name,
      'formData.product_unit': product.unit
    })
  },

  // 表单输入
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value

    this.setData({
      [`formData.${field}`]: value
    })
  },

  // 开关切换
  onSwitchChange(e) {
    const field = e.currentTarget.dataset.field
    const checked = e.detail.value

    this.setData({
      [`formData.${field}`]: checked
    })
  },

  // 保存任务
  async onSave() {
    const { isEditing, currentTask, formData } = this.data

    // 表单验证
    if (formData.config_type === 'position') {
      if (!formData.position) {
        wx.showToast({
          title: '请选择岗位',
          icon: 'none'
        })
        return
      }
    } else {
      if (!formData.employee_id) {
        wx.showToast({
          title: '请选择员工',
          icon: 'none'
        })
        return
      }
    }

    if (!formData.product_code) {
      wx.showToast({
        title: '请选择产品',
        icon: 'none'
      })
      return
    }

    if (!formData.target_value || parseFloat(formData.target_value) < 0) {
      wx.showToast({
        title: '请输入有效的目标数量',
        icon: 'none'
      })
      return
    }

    if (!formData.score_weight || parseFloat(formData.score_weight) < 0) {
      wx.showToast({
        title: '请输入有效的权重',
        icon: 'none'
      })
      return
    }

    try {
      wx.showLoading({ title: '保存中...' })

      const taskData = {
        product_code: formData.product_code,
        target_value: parseFloat(formData.target_value),
        score_weight: parseFloat(formData.score_weight),
        is_active: formData.is_active
      }

      if (formData.config_type === 'position') {
        taskData.position = formData.position
      } else {
        taskData.employee_id = formData.employee_id
        taskData.employee_name = formData.employee_name
      }

      let res
      if (isEditing) {
        // 更新
        res = await wx.cloud.callFunction({
          name: 'manageTask',
          data: {
            action: 'update',
            taskId: currentTask._id,
            taskData
          }
        })
      } else {
        // 新增
        res = await wx.cloud.callFunction({
          name: 'manageTask',
          data: {
            action: 'add',
            taskData
          }
        })
      }

      wx.hideLoading()

      if (res.result.code === 0) {
        wx.showToast({
          title: '保存成功',
          icon: 'success'
        })
        this.hideModal()
        this.loadTasks()
      } else {
        wx.showToast({
          title: res.result.message || '保存失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('保存任务失败:', err)
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      })
    }
  },

  // 隐藏弹窗
  hideModal() {
    this.setData({
      showModal: false
    })
  }
})
