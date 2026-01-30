Page({
  data: {
    products: [],
    filteredProducts: [],
    categories: ['个人业务', '对公业务', '理财业务', '保险业务', '贵金属业务', '其他'],
    searchKeyword: '',
    selectedCategory: '',
    showModal: false,
    isEditing: false,
    currentProduct: null,
    formData: {
      name: '',
      code: '',
      unit: '',
      category: '',
      categoryIndex: 0,
      sort_order: 0,
      is_active: true
    }
  },

  onLoad() {
    this.loadProducts()
  },

  onShow() {
    this.loadProducts()
  },

  // 加载产品列表
  async loadProducts() {
    try {
      wx.showLoading({ title: '加载中...' })

      const res = await wx.cloud.callFunction({
        name: 'manageProduct',
        data: {
          action: 'list'
        }
      })

      wx.hideLoading()

      if (res.result.code === 0) {
        this.setData({
          products: res.result.data,
          filteredProducts: res.result.data
        })
      } else {
        wx.showToast({
          title: res.result.message || '加载失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('加载产品列表失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 搜索输入
  onSearchInput(e) {
    const keyword = e.detail.value
    this.setData({ searchKeyword: keyword })
    this.filterProducts()
  },

  // 分类筛选
  onCategoryChange(e) {
    const index = e.detail.value
    const category = index === '0' ? '' : this.data.categories[index - 1]
    this.setData({ selectedCategory: category })
    this.filterProducts()
  },

  // 过滤产品
  filterProducts() {
    let { products, searchKeyword, selectedCategory } = this.data

    products = products.filter(product => {
      // 名称搜索
      let nameMatch = true
      if (searchKeyword) {
        nameMatch = product.name.includes(searchKeyword)
      }

      // 分类筛选
      let categoryMatch = true
      if (selectedCategory) {
        categoryMatch = product.category === selectedCategory
      }

      return nameMatch && categoryMatch
    })

    this.setData({ filteredProducts: products })
  },

  // 显示新增弹窗
  showAddModal() {
    this.setData({
      showModal: true,
      isEditing: false,
      currentProduct: null,
      formData: {
        name: '',
        code: '',
        unit: '',
        category: '',
        categoryIndex: 0,
        sort_order: 0,
        is_active: true
      }
    })
  },

  // 编辑产品
  onEdit(e) {
    const product = e.currentTarget.dataset.product
    const categoryIndex = this.data.categories.indexOf(product.category)

    this.setData({
      showModal: true,
      isEditing: true,
      currentProduct: product,
      formData: {
        name: product.name,
        code: product.code,
        unit: product.unit,
        category: product.category,
        categoryIndex: categoryIndex >= 0 ? categoryIndex : 0,
        sort_order: product.sort_order || 0,
        is_active: product.is_active
      }
    })
  },

  // 删除产品
  onDelete(e) {
    const product = e.currentTarget.dataset.product

    wx.showModal({
      title: '确认删除',
      content: `确定要删除产品"${product.name}"吗？`,
      success: async (res) => {
        if (res.confirm) {
          await this.deleteProduct(product._id)
        }
      }
    })
  },

  // 执行删除
  async deleteProduct(productId) {
    try {
      wx.showLoading({ title: '删除中...' })

      const res = await wx.cloud.callFunction({
        name: 'manageProduct',
        data: {
          action: 'delete',
          productId
        }
      })

      wx.hideLoading()

      if (res.result.code === 0) {
        wx.showToast({
          title: '删除成功',
          icon: 'success'
        })
        this.loadProducts()
      } else {
        wx.showToast({
          title: res.result.message || '删除失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('删除产品失败:', err)
      wx.showToast({
        title: '删除失败',
        icon: 'none'
      })
    }
  },

  // 表单输入
  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value

    this.setData({
      [`formData.${field}`]: value
    })
  },

  // 分类选择
  onCategoryPickerChange(e) {
    const index = parseInt(e.detail.value)
    const category = this.data.categories[index]
    this.setData({
      'formData.category': category,
      'formData.categoryIndex': index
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

  // 保存产品
  async onSave() {
    const { isEditing, currentProduct, formData } = this.data

    // 表单验证
    if (!formData.name) {
      wx.showToast({
        title: '请输入产品名称',
        icon: 'none'
      })
      return
    }

    if (!formData.code) {
      wx.showToast({
        title: '请输入产品代码',
        icon: 'none'
      })
      return
    }

    if (!formData.unit) {
      wx.showToast({
        title: '请输入产品单位',
        icon: 'none'
      })
      return
    }

    if (!formData.category) {
      wx.showToast({
        title: '请选择产品分类',
        icon: 'none'
      })
      return
    }

    try {
      wx.showLoading({ title: '保存中...' })

      const data = {
        name: formData.name,
        code: formData.code,
        unit: formData.unit,
        category: formData.category,
        sort_order: parseInt(formData.sort_order) || 0,
        is_active: formData.is_active
      }

      let res
      if (isEditing) {
        // 更新
        res = await wx.cloud.callFunction({
          name: 'manageProduct',
          data: {
            action: 'update',
            productId: currentProduct._id,
            productData: data
          }
        })
      } else {
        // 新增
        res = await wx.cloud.callFunction({
          name: 'manageProduct',
          data: {
            action: 'add',
            productData: data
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
        this.loadProducts()
      } else {
        wx.showToast({
          title: res.result.message || '保存失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('保存产品失败:', err)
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
  },

  // 点击产品卡片
  onProductTap(e) {
    const product = e.currentTarget.dataset.product
    console.log('点击产品:', product)
  }
})
