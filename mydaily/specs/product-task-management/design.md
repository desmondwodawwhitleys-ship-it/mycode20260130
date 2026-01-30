# 产品任务管理系统技术方案设计

## 1. 系统架构概述

### 1.1 技术栈

- **前端**：微信小程序原生开发
- **后端**：微信云开发（云函数）
- **数据库**：腾讯云云开发 NoSQL 数据库
- **云函数运行时**：Node.js 16.13

### 1.2 架构设计

```mermaid
graph TB
    A[用户端] --> B[员工小程序]
    A --> C[管理员小程序]
    
    B --> D[云数据库]
    C --> D
    
    D --> E[product_library<br/>产品库]
    D --> F[task_config<br/>任务配置]
    D --> G[daily_records<br/>每日记录]
    D --> H[performance_records<br/>绩效记录]
    D --> I[grades<br/>评分记录]
    D --> J[users<br/>用户表]
    
    B --> K[云函数]
    C --> K
    
    K --> L[calculateScore<br/>计算得分]
    K --> M[manageProduct<br/>产品管理]
    K --> N[manageTask<br/>任务管理]
    K --> O[getTeamProgress<br/>团队进度]
```

## 2. 数据库设计

### 2.1 新增集合

#### 2.1.1 product_library（产品库）

存储所有银行产品的信息，支持增删改查。

```javascript
{
  _id: "自动生成",
  name: "企微添客",              // 产品名称
  code: "wechat_add_customer",   // 产品代码（唯一标识）
  unit: "户",                   // 产品单位
  category: "个人业务",          // 产品分类
  sort_order: 1,                // 排序序号
  is_active: true,               // 是否启用
  create_time: Date,            // 创建时间
  update_time: Date             // 更新时间
}
```

**索引设计：**
- `code`：唯一索引
- `category`：普通索引
- `is_active`：普通索引
- `sort_order`：普通索引

#### 2.1.2 task_config（任务配置）

存储管理员配置的任务指标，支持团队级别和员工级别的配置。

```javascript
{
  _id: "自动生成",
  product_code: "wechat_add_customer",  // 产品代码（关联 product_library）
  product_name: "企微添客",              // 产品名称（冗余字段，方便查询）
  position: "客服经理",                 // 岗位（团队级别配置）
  employee_id: "",                       // 员工ID（员工级别配置，为空表示团队配置）
  employee_name: "",                     // 员工姓名（冗余字段）
  target_value: 5,                       // 目标数量
  score_weight: 10,                      // 权重（分值）
  is_active: true,                       // 是否启用
  config_level: "position",             // 配置级别：position=岗位级，employee=员工级
  create_time: Date,                   // 创建时间
  update_time: Date                     // 更新时间
}
```

**索引设计：**
- `product_code` + `position` + `config_level`：复合索引（团队级配置查询）
- `product_code` + `employee_id` + `config_level`：复合索引（员工级配置查询）
- `employee_id`：普通索引
- `position`：普通索引
- `is_active`：普通索引

### 2.2 修改现有集合

#### 2.2.1 daily_records（每日记录）

无需修改结构，`business_data` 字段本身就是动态的，可以存储任意产品数据。

当前结构：
```javascript
{
  _id: "自动生成",
  user_id: "用户ID",
  realName: "姓名",
  position: "岗位",
  date: Date,
  business_data: {
    wechat_add_customer: 5,
    third_bind_card: 30,
    // ... 动态字段
  },
  business_score: 10,
  week_number: 5,
  // ... 其他字段
}
```

### 2.3 数据初始化

#### 2.3.1 初始化产品库数据

需要在首次部署时初始化29种产品：

```javascript
const products = [
  { name: "企微添客", code: "wechat_add_customer", unit: "户", category: "个人业务", sort_order: 1 },
  { name: "三方绑卡", code: "third_bind_card", unit: "个", category: "个人业务", sort_order: 2 },
  { name: "兴农通", code: "xingnongtong", unit: "户", category: "个人业务", sort_order: 3 },
  { name: "升金有余", code: "shengjinyouyu", unit: "户", category: "个人业务", sort_order: 4 },
  { name: "闭环信用卡", code: "closed_credit_card", unit: "张", category: "个人业务", sort_order: 5 },
  { name: "个人养老金", code: "personal_pension", unit: "户", category: "个人业务", sort_order: 6 },
  { name: "有效商户", code: "valid_merchant", unit: "户", category: "对公业务", sort_order: 7 },
  { name: "社保卡", code: "social_security_card", unit: "张", category: "个人业务", sort_order: 8 },
  { name: "个人理财", code: "personal_finance", unit: "万元", category: "理财业务", sort_order: 9 },
  { name: "期交保险", code: "term_insurance", unit: "万元", category: "保险业务", sort_order: 10 },
  { name: "趸交保险", code: "single_insurance", unit: "万元", category: "保险业务", sort_order: 11 },
  { name: "新开对公结算户", code: "new_corporate_settle_account", unit: "户", category: "对公业务", sort_order: 12 },
  { name: "新开对公基本户", code: "new_corporate_basic_account", unit: "户", category: "对公业务", sort_order: 13 },
  { name: "普惠拓户", code: "puhui_expand", unit: "户", category: "对公业务", sort_order: 14 },
  { name: "法人理财", code: "legal_finance", unit: "万元", category: "理财业务", sort_order: 15 },
  { name: "贵金属销售", code: "precious_metal_sales", unit: "套", category: "贵金属业务", sort_order: 16 },
  { name: "个人贵金属拓户", code: "personal_precious_metal", unit: "户", category: "贵金属业务", sort_order: 17 },
  { name: "法人贵金属拓户", code: "legal_precious_metal", unit: "户", category: "贵金属业务", sort_order: 18 },
  { name: "收费信使", code: "paid_messenger", unit: "个", category: "个人业务", sort_order: 19 },
  { name: "公众号绑卡", code: "public_bind_card", unit: "户", category: "个人业务", sort_order: 20 },
  { name: "车险", code: "car_insurance", unit: "个", category: "保险业务", sort_order: 21 },
  { name: "权益类基金", code: "equity_fund", unit: "万元", category: "理财业务", sort_order: 22 },
  { name: "债权类基金", code: "debt_fund", unit: "万元", category: "理财业务", sort_order: 23 },
  { name: "基金定投", code: "fund_investment", unit: "户", category: "理财业务", sort_order: 24 },
  { name: "三方存管", code: "third_party_custody", unit: "户", category: "个人业务", sort_order: 25 },
  { name: "新开机构户", code: "new_institution_account", unit: "户", category: "对公业务", sort_order: 26 },
  { name: "融e借", code: "rong_e_loan", unit: "万元", category: "个人业务", sort_order: 27 },
  { name: "手机银行", code: "mobile_banking", unit: "个", category: "个人业务", sort_order: 28 },
  { name: "柜台债", code: "counter_bond", unit: "个", category: "理财业务", sort_order: 29 },
  { name: "活钱通", code: "huoqiantong", unit: "个", category: "个人业务", sort_order: 30 },
  { name: "对公数字钱包", code: "corporate_digital_wallet", unit: "个", category: "对公业务", sort_order: 31 }
]
```

## 3. 云函数设计

### 3.1 manageProduct（产品管理）

提供产品库的增删改查功能。

```javascript
exports.main = async (event, context) => {
  const { action, productData, productId } = event
  
  // action: 'list' | 'add' | 'update' | 'delete' | 'getById'
  
  switch(action) {
    case 'list':
      // 返回所有产品列表
      // 支持按分类筛选
      break
      
    case 'add':
      // 新增产品
      // 验证 product_code 唯一性
      break
      
    case 'update':
      // 更新产品信息
      break
      
    case 'delete':
      // 删除产品（需要检查是否被任务配置引用）
      break
      
    case 'getById':
      // 获取单个产品详情
      break
  }
}
```

### 3.2 manageTask（任务管理）

提供任务配置的增删改查功能。

```javascript
exports.main = async (event, context) => {
  const { action, taskData, taskId, position, employeeId } = event
  
  // action: 'list' | 'add' | 'update' | 'delete' | 'getByPosition' | 'getByEmployee'
  
  switch(action) {
    case 'list':
      // 返回所有任务配置
      // 支持按岗位、员工筛选
      break
      
    case 'add':
      // 新增任务配置
      // 支持岗位级别和员工级别
      break
      
    case 'update':
      // 更新任务配置
      break
      
    case 'delete':
      // 删除任务配置
      break
      
    case 'getByPosition':
      // 获取指定岗位的任务配置
      // 返回团队级别 + 员工级别配置（如果有）
      break
      
    case 'getByEmployee':
      // 获取指定员工的任务配置
      // 优先返回员工级别配置，其次返回岗位级别配置
      break
  }
}
```

### 3.3 修改 calculateScore（计算得分）

修改现有云函数，从 `task_config` 集合读取任务配置，而不是硬编码。

```javascript
// 修改部分代码
const kpiRes = await db.collection('task_config').where({
  _.or([
    {
      position: user.position,
      config_level: 'position',
      is_active: true
    },
    {
      employee_id: userId,
      config_level: 'employee',
      is_active: true
    }
  ])
}).get()

const kpiItems = kpiRes.data
let totalBusinessScoreAuto = 0
const itemScores = {}

// 员工级配置优先于岗位级配置
const mergedTasks = []
const taskMap = new Map()

kpiItems.forEach(kpi => {
  const key = kpi.product_code
  if (!taskMap.has(key)) {
    taskMap.set(key, kpi)
  } else {
    const existing = taskMap.get(key)
    // 员工级配置覆盖岗位级配置
    if (kpi.config_level === 'employee') {
      taskMap.set(key, kpi)
    }
  }
})

mergedTasks = Array.from(taskMap.values())

for (const kpi of mergedTasks) {
  const code = kpi.product_code
  const scoreWeight = kpi.score_weight
  const targetValue = kpi.target_value
  let totalCompleted = 0
  
  for (const record of dailyRes.data) {
    if (record.business_data && record.business_data[code]) {
      totalCompleted += record.business_data[code] || 0
    }
  }
  
  const completionRate = targetValue > 0 ? totalCompleted / targetValue : 0
  const itemScore = Math.min(scoreWeight * completionRate, scoreWeight * 1.2)
  itemScores[code] = {
    target: targetValue,
    completed: totalCompleted,
    rate: completionRate,
    score: itemScore,
    product_name: kpi.product_name
  }

  totalBusinessScoreAuto += itemScore
}
```

### 3.4 getTeamProgress（团队进度）

新增云函数，提供团队完成情况查询功能。

```javascript
exports.main = async (event, context) => {
  const { timeRange, startDate, endDate } = event
  
  // timeRange: 'week' | 'month' | 'quarter'
  // startDate, endDate: 自定义时间范围
  
  // 1. 获取所有任务配置（按产品聚合）
  // 2. 查询指定时间范围内的 daily_records
  // 3. 按产品汇总完成数量
  // 4. 计算每个产品的完成进度
  // 5. 按完成数降序排列
  
  return {
    code: 0,
    data: [
      {
        product_code: "wechat_add_customer",
        product_name: "企微添客",
        unit: "户",
        completed: 25,
        target: 30,
        progress: 83.33,
        progress_str: "25/30"
      },
      // ...
    ]
  }
}
```

## 4. 前端页面设计

### 4.1 新增页面

#### 4.1.1 pages/admin-product-config/index（产品库管理）

**功能：**
- 显示所有产品列表（网格布局）
- 新增产品（模态框表单）
- 编辑产品（模态框表单）
- 删除产品（二次确认）
- 搜索产品
- 按分类筛选

**数据流：**
```mermaid
sequenceDiagram
    participant Admin
    participant Page
    participant CloudFunction
    participant Database
    
    Admin->>Page: 打开页面
    Page->>CloudFunction: manageProduct({action: 'list'})
    CloudFunction->>Database: 查询 product_library
    Database-->>CloudFunction: 返回产品列表
    CloudFunction-->>Page: 返回产品列表
    Page-->>Admin: 显示产品列表
    
    Admin->>Page: 新增产品
    Page->>CloudFunction: manageProduct({action: 'add', productData})
    CloudFunction->>Database: 插入 product_library
    Database-->>CloudFunction: 成功
    CloudFunction-->>Page: 返回成功
    Page-->>Admin: 刷新列表
```

#### 4.1.2 pages/admin-task-config/index（任务配置管理）

**功能：**
- 顶部标签切换岗位
- 显示当前岗位的任务配置列表
- 新增任务（从产品库下拉选择）
- 编辑任务
- 删除任务
- 启用/禁用任务
- 查看该岗位员工列表（跳转到员工个性化配置）

**数据流：**
```mermaid
sequenceDiagram
    participant Admin
    participant Page
    participant CloudFunction
    participant Database
    
    Admin->>Page: 选择岗位
    Page->>CloudFunction: manageTask({action: 'getByPosition', position})
    CloudFunction->>Database: 查询 task_config
    Database-->>CloudFunction: 返回任务配置
    CloudFunction-->>Page: 返回任务配置
    Page-->>Admin: 显示任务列表
    
    Admin->>Page: 新增任务
    Page->>Page: 显示产品选择下拉框
    Admin->>Page: 选择产品并设置目标
    Page->>CloudFunction: manageTask({action: 'add', taskData})
    CloudFunction->>Database: 插入 task_config
    Database-->>CloudFunction: 成功
    CloudFunction-->>Page: 返回成功
    Page-->>Admin: 刷新列表
```

#### 4.1.3 pages/admin-employee-task/index（员工个性化任务配置）

**功能：**
- 员工选择器（下拉菜单）
- 显示该员工的当前任务配置
- 显示该员工所属岗位的默认配置（参考）
- 新增个性化任务
- 编辑个性化任务
- 删除个性化任务（恢复使用岗位配置）

#### 4.1.4 pages/product-progress/index（产品进度展示）

**功能：**
- 顶部时间维度切换（周/月/季度）
- 显示所有产品的完成进度
- 按完成数降序排列
- 点击查看产品详情（各员工完成情况）

### 4.2 修改现有页面

#### 4.2.1 pages/report/index（员工每日填报）

**修改点：**

1. **初始化逻辑**：
   - 不再从 `getMockIndicators` 获取硬编码的指标
   - 从产品库获取所有产品列表
   - 从任务配置获取该员工的任务配置
   - 显示所有产品，但只对任务配置中的产品计算得分

2. **产品选择UI**：
   - 左侧：产品库列表（支持搜索、筛选）
   - 右侧：已选产品填报表单

3. **评分逻辑**：
   - 只对任务配置中启用的产品计算得分
   - 其他产品仅记录数据，不影响得分

**修改后的数据流：**
```mermaid
sequenceDiagram
    participant Employee
    participant Page
    participant CloudFunction
    participant Database
    
    Employee->>Page: 打开填报页面
    Page->>CloudFunction: manageProduct({action: 'list'})
    CloudFunction-->>Page: 返回产品列表
    Page->>CloudFunction: manageTask({action: 'getByEmployee', employeeId})
    CloudFunction-->>Page: 返回任务配置
    Page-->>Employee: 显示所有产品 + 任务标记
    
    Employee->>Page: 选择产品并输入数量
    Page->>Page: 计算得分（只对任务配置中的产品）
    Page-->>Employee: 显示得分
    
    Employee->>Page: 提交
    Page->>Database: 保存 daily_records
    Page->>CloudFunction: calculateScore()
    CloudFunction-->>Page: 返回计算结果
    Page-->>Employee: 显示成功
```

#### 4.2.2 pages/admin-display/index（管理员团队展示）

**修改点：**

1. **团队完成情况tab**：
   - 使用 `getTeamProgress` 云函数
   - 显示所有产品的完成进度
   - 按完成数降序排列

2. **数据来源**：
   - 完成数量：从 `daily_records` 汇总
   - 目标数量：从 `task_config` 汇总

## 5. 接口设计

### 5.1 manageProduct 接口

#### 5.1.1 获取产品列表

```javascript
// 请求
{
  action: 'list',
  category: '个人业务',  // 可选，按分类筛选
  is_active: true        // 可选，按启用状态筛选
}

// 响应
{
  code: 0,
  message: '成功',
  data: [
    {
      _id: 'xxx',
      name: '企微添客',
      code: 'wechat_add_customer',
      unit: '户',
      category: '个人业务',
      is_active: true
    },
    // ...
  ]
}
```

#### 5.1.2 新增产品

```javascript
// 请求
{
  action: 'add',
  productData: {
    name: '企微添客',
    code: 'wechat_add_customer',
    unit: '户',
    category: '个人业务',
    sort_order: 1
  }
}

// 响应
{
  code: 0,
  message: '添加成功',
  data: {
    _id: 'xxx'
  }
}
```

### 5.2 manageTask 接口

#### 5.2.1 获取员工任务配置

```javascript
// 请求
{
  action: 'getByEmployee',
  employeeId: 'xxx'
}

// 响应
{
  code: 0,
  message: '成功',
  data: {
    positionTasks: [
      // 岗位级别配置
      {
        _id: 'xxx',
        product_code: 'wechat_add_customer',
        product_name: '企微添客',
        target_value: 5,
        score_weight: 10,
        is_active: true
      }
    ],
    employeeTasks: [
      // 员工级别配置
      {
        _id: 'yyy',
        product_code: 'third_bind_card',
        product_name: '三方绑卡',
        target_value: 20,
        score_weight: 5,
        is_active: true
      }
    ],
    mergedTasks: [
      // 合并后的任务（员工级覆盖岗位级）
      {
        _id: 'xxx',
        product_code: 'wechat_add_customer',
        product_name: '企微添客',
        target_value: 5,
        score_weight: 10,
        is_active: true,
        config_level: 'position'
      },
      {
        _id: 'yyy',
        product_code: 'third_bind_card',
        product_name: '三方绑卡',
        target_value: 20,
        score_weight: 5,
        is_active: true,
        config_level: 'employee'
      }
    ]
  }
}
```

### 5.3 getTeamProgress 接口

```javascript
// 请求
{
  timeRange: 'week',  // 'week' | 'month' | 'quarter'
  startDate: '2026-01-01',  // 可选
  endDate: '2026-01-30'     // 可选
}

// 响应
{
  code: 0,
  message: '成功',
  data: [
    {
      product_code: 'wechat_add_customer',
      product_name: '企微添客',
      unit: '户',
      completed: 25,
      target: 30,
      progress: 83.33,
      progress_str: '25/30'
    },
    // ...
  ]
}
```

## 6. 安全规则设计

### 6.1 product_library 安全规则

```javascript
{
  "read": "auth.role == 1",  // 只有管理员可以读取
  "write": "auth.role == 1"  // 只有管理员可以写入
}
```

### 6.2 task_config 安全规则

```javascript
{
  "read": "auth.role == 1",  // 只有管理员可以读取
  "write": "auth.role == 1"  // 只有管理员可以写入
}
```

### 6.3 daily_records 安全规则

```javascript
{
  "read": "auth.openid == doc.openid || auth.role == 1",  // 用户只能看自己的，管理员可以看所有
  "write": "auth.openid == doc.openid"  // 用户只能写自己的
}
```

## 7. 数据迁移方案

### 7.1 初始化产品库

创建初始化脚本，在首次部署时执行。

### 7.2 迁移现有任务配置

如果 `kpi_items` 集合有数据，需要迁移到 `task_config` 集合：

```javascript
// 迁移逻辑
db.collection('kpi_items').get().then(res => {
  const tasks = res.data.map(item => ({
    product_code: item.code,
    product_name: item.name,
    position: item.position,
    target_value: item.target_value,
    score_weight: item.score_weight,
    is_active: item.is_active,
    config_level: 'position',
    create_time: new Date(),
    update_time: new Date()
  }))
  
  return db.collection('task_config').add({ data: tasks })
})
```

## 8. 测试策略

### 8.1 单元测试

- 云函数逻辑测试
- 评分计算准确性测试
- 数据聚合测试

### 8.2 集成测试

- 员工填报 → 评分 → 显示完整流程测试
- 管理员配置任务 → 员工填报 → 评分验证流程测试

### 8.3 性能测试

- 产品列表加载性能（目标 < 1s）
- 任务配置保存性能（目标 < 500ms）
- 团队进度查询性能（目标 < 2s）

### 8.4 兼容性测试

- 微信小程序基础库 2.0+ 兼容性测试
- 不同机型适配测试

## 9. 部署策略

### 9.1 数据库部署

1. 创建 `product_library` 集合
2. 创建 `task_config` 集合
3. 配置索引
4. 设置安全规则
5. 初始化产品库数据

### 9.2 云函数部署

1. 创建 `manageProduct` 云函数
2. 创建 `manageTask` 云函数
3. 创建 `getTeamProgress` 云函数
4. 修改 `calculateScore` 云函数

### 9.3 前端部署

1. 新增管理页面
2. 修改员工填报页面
3. 修改管理员展示页面

## 10. 回滚方案

如果出现问题，可以：
1. 回滚云函数到旧版本
2. 恢复数据库快照
3. 暂时使用硬编码的任务配置
