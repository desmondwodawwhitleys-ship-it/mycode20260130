# 产品任务管理系统实施计划

## 任务分解

### Phase 1: 数据库准备

- [ ] 1.1 创建 product_library 集合
  - 使用 createCollection 工具创建集合
  - _Requirement: 1

- [ ] 1.2 创建 task_config 集合
  - 使用 createCollection 工具创建集合
  - _Requirement: 2

- [ ] 1.3 配置 product_library 索引
  - 为 code 字段创建唯一索引
  - 为 category、is_active、sort_order 创建普通索引
  - _Requirement: 1

- [ ] 1.4 配置 task_config 索引
  - 创建复合索引：(product_code, position, config_level)
  - 创建复合索引：(product_code, employee_id, config_level)
  - 为 employee_id、position、is_active 创建普通索引
  - _Requirement: 2

- [ ] 1.5 初始化产品库数据
  - 创建初始化脚本，插入29种产品
  - 验证数据完整性
  - _Requirement: 1

- [ ] 1.6 设置安全规则
  - 为 product_library 设置安全规则（仅管理员可读写）
  - 为 task_config 设置安全规则（仅管理员可读写）
  - _Requirement: 1, 2

### Phase 2: 云函数开发

- [ ] 2.1 创建 manageProduct 云函数
  - 实现 list、add、update、delete、getById 接口
  - 添加参数校验和错误处理
  - _Requirement: 1

- [ ] 2.2 创建 manageTask 云函数
  - 实现 list、add、update、delete 接口
  - 实现 getByPosition 接口（获取岗位任务配置）
  - 实现 getByEmployee 接口（获取员工任务配置，合并岗位级和员工级配置）
  - 添加配置优先级逻辑（员工级 > 岗位级）
  - _Requirement: 2, 4

- [ ] 2.3 创建 getTeamProgress 云函数
  - 实现 timeRange 参数（week/month/quarter）
  - 查询任务配置并汇总目标数量
  - 查询 daily_records 并汇总完成数量
  - 计算完成进度百分比
  - 按完成数降序排列
  - _Requirement: 5

- [ ] 2.4 修改 calculateScore 云函数
  - 替换 kpi_items 查询为 task_config 查询
  - 实现任务合并逻辑（员工级覆盖岗位级）
  - 更新评分公式，使用 task_config 的配置
  - 保存 product_name 到 itemScores
  - 测试评分逻辑正确性
  - _Requirement: 3, 4

- [ ] 2.5 部署所有云函数
  - 使用 createFunction 工具部署 manageProduct
  - 使用 createFunction 工具部署 manageTask
  - 使用 createFunction 工具部署 getTeamProgress
  - 使用 updateFunctionCode 工具更新 calculateScore
  - 验证云函数部署成功
  - _Requirement: 1, 2, 3, 4, 5

### Phase 3: 管理员页面开发

- [ ] 3.1 创建产品库管理页面（pages/admin-product-config）
  - 创建 index.wxml：网格布局展示产品列表
  - 创建 index.wxss：Luxury 风格样式
  - 创建 index.js：页面逻辑
  - 实现产品列表展示（调用 manageProduct）
  - 实现搜索和分类筛选功能
  - 实现新增产品弹窗
  - 实现编辑产品功能
  - 实现删除产品功能（带二次确认）
  - _Requirement: 1

- [ ] 3.2 创建任务配置管理页面（pages/admin-task-config）
  - 创建 index.wxml：岗位标签 + 任务列表表格
  - 创建 index.wxss：Luxury 风格样式
  - 创建 index.js：页面逻辑
  - 实现岗位切换功能
  - 实现任务列表展示（调用 manageTask）
  - 实现新增任务功能（从产品库下拉选择）
  - 实现编辑任务功能
  - 实现删除任务功能
  - 实现启用/禁用任务功能
  - 实现跳转到员工个性化配置
  - _Requirement: 2, 6

- [ ] 3.3 创建员工个性化任务配置页面（pages/admin-employee-task）
  - 创建 index.wxml：员工选择器 + 任务列表
  - 创建 index.wxss：Luxury 风格样式
  - 创建 index.js：页面逻辑
  - 实现员工下拉选择
  - 实现该员工的任务列表展示
  - 显示岗位默认配置作为参考
  - 实现新增个性化任务
  - 实现编辑个性化任务
  - 实现删除个性化任务（恢复岗位配置）
  - _Requirement: 6

- [ ] 3.4 创建产品进度展示页面（pages/product-progress）
  - 创建 index.wxml：时间维度切换 + 产品进度列表
  - 创建 index.wxss：Luxury 风格样式
  - 创建 index.js：页面逻辑
  - 实现时间维度切换（week/month/quarter）
  - 实现产品进度列表展示（调用 getTeamProgress）
  - 实现进度条可视化
  - 按完成数降序排列
  - 实现点击查看详情（各员工完成情况）
  - _Requirement: 5

- [ ] 3.5 修改管理员主页
  - 添加"产品库管理"入口
  - 添加"任务配置"入口
  - 添加"产品进度"入口
  - 更新 app.json 注册新页面
  - _Requirement: 1, 2, 5

### Phase 4: 员工页面修改

- [ ] 4.1 修改员工每日填报页面（pages/report）
  - 修改 index.js：
    - 移除 getMockIndicators 硬编码逻辑
    - 调用 manageProduct 获取产品列表
    - 调用 manageTask 获取员工任务配置
    - 实现产品选择功能（添加/移除）
    - 实现产品和任务标记显示
    - 修改 calculateScores 只对任务配置中的产品计算得分
  - 修改 index.wxml：
    - 重构为左右布局：左侧产品库 + 右侧填报单
    - 添加产品搜索框
    - 添加分类筛选器
    - 显示任务标记（✓ 表示该产品计入得分）
  - 修改 index.wxss：更新样式以适应新布局
  - 实现产品选择记忆功能（本地存储）
  - _Requirement: 2, 3

- [ ] 4.2 优化员工填报体验
  - 添加一键复制昨日数据功能（适配新的产品选择逻辑）
  - 添加清空所有数据功能
  - 添加使用上次选择产品功能
  - 优化移动端交互体验
  - _Requirement: 2

### Phase 5: 管理员展示页面修改

- [ ] 5.1 修改团队完成情况页面（pages/admin-display）
  - 修改 loadTeamProgress 函数：
    - 调用 getTeamProgress 云函数
    - 移除硬编码的产品列表
  - 修改 index.wxml：
    - 更新产品进度展示（从云函数返回的数据）
    - 显示产品单位
    - 显示完成进度百分比
  - 修改 index.wxss：优化进度条样式
  - _Requirement: 5

- [ ] 5.2 修改员工排名页面
  - 验证排名计算是否使用新的 calculateScore 逻辑
  - 确保显示的产品数据与任务配置一致
  - _Requirement: 5

### Phase 6: 数据迁移

- [ ] 6.1 创建数据迁移脚本
  - 检查 kpi_items 集合是否有数据
  - 如果有数据，迁移到 task_config 集合
  - 设置 config_level 为 'position'
  - 验证迁移数据完整性
  - _Requirement: 2

- [ ] 6.2 执行数据迁移
  - 在测试环境执行迁移脚本
  - 验证迁移结果
  - 备份迁移前数据
  - _Requirement: 2

### Phase 7: 测试与优化

- [ ] 7.1 单元测试
  - 测试 manageProduct 各接口功能
  - 测试 manageTask 各接口功能
  - 测试 getTeamProgress 聚合逻辑
  - 测试 calculateScore 评分逻辑
  - 验证任务配置优先级（员工级 > 岗位级）
  - 验证只对选定任务打分
  - _Requirement: 3, 4

- [ ] 7.2 集成测试
  - 完整流程测试：管理员配置任务 → 员工填报 → 评分计算 → 结果展示
  - 测试员工个性化配置功能
  - 测试产品进度查询功能
  - 测试产品库管理功能
  - _Requirement: 1, 2, 3, 4, 5, 6

- [ ] 7.3 性能测试
  - 测试产品列表加载性能（目标 < 1s）
  - 测试任务配置保存性能（目标 < 500ms）
  - 测试团队进度查询性能（目标 < 2s）
  - 测试评分计算性能（目标 < 3s）
  - _Requirement: 非功能需求

- [ ] 7.4 兼容性测试
  - 测试不同微信版本兼容性
  - 测试不同机型适配
  - 测试网络异常情况处理
  - _Requirement: 非功能需求

- [ ] 7.5 优化与修复
  - 根据测试结果修复bug
  - 优化页面加载性能
  - 优化用户体验
  - 优化错误提示信息
  - _Requirement: 非功能需求

### Phase 8: 文档与部署

- [ ] 8.1 编写用户文档
  - 产品库管理操作指南
  - 任务配置操作指南
  - 员工个性化配置操作指南
  - 员工填报操作指南
  - 产品进度查看指南
  - _Requirement: 非功能需求

- [ ] 8.2 更新上线检查清单
  - 添加新功能的检查项
  - 添加数据迁移步骤
  - 添加回滚方案
  - _Requirement: 非功能需求

- [ ] 8.3 准备生产环境部署
  - 备份生产数据库
  - 在生产环境创建集合
  - 在生产环境初始化产品库数据
  - 在生产环境设置安全规则
  - 部署云函数到生产环境
  - _Requirement: 1, 2

- [ ] 8.4 执行生产环境部署
  - 执行数据迁移（如有必要）
  - 验证部署结果
  - 进行冒烟测试
  - 发布新版本小程序
  - _Requirement: 1, 2, 3, 4, 5, 6

### Phase 9: 上线后验证

- [ ] 9.1 验证产品库功能
  - 验证产品列表展示正常
  - 验证新增产品功能
  - 验证编辑产品功能
  - 验证删除产品功能
  - _Requirement: 1

- [ ] 9.2 验证任务配置功能
  - 验证岗位任务配置
  - 验证员工个性化配置
  - 验证任务配置优先级
  - 验证任务启用/禁用
  - _Requirement: 2, 6

- [ ] 9.3 验证员工填报功能
  - 验证产品选择功能
  - 验证填报数据保存
  - 验证得分计算准确性
  - 验证只对选定任务打分
  - _Requirement: 2, 3, 4

- [ ] 9.4 验证产品进度功能
  - 验证团队完成情况展示
  - 验证时间维度切换
  - 验证完成进度计算准确性
  - 验证排序功能
  - _Requirement: 5

- [ ] 9.5 监控与反馈
  - 监控云函数运行情况
  - 收集用户反馈
  - 及时处理问题
  - 准备回滚方案（如有必要）
  - _Requirement: 非功能需求

## 优先级说明

**P0 - 核心功能（必须完成）：**
- Phase 1: 数据库准备
- Phase 2.1-2.4: 云函数核心功能
- Phase 4.1: 员工填报页面修改
- Phase 5.1: 管理员展示页面修改
- Phase 7.1: 单元测试
- Phase 8.3-8.4: 生产环境部署

**P1 - 重要功能（强烈建议）：**
- Phase 3.1-3.4: 管理员页面开发
- Phase 4.2: 员工填报体验优化
- Phase 6: 数据迁移
- Phase 7.2: 集成测试
- Phase 9: 上线后验证

**P2 - 优化功能（可以后续迭代）：**
- Phase 2.5: 云函数部署优化
- Phase 7.3-7.4: 性能和兼容性测试
- Phase 7.5: 优化与修复
- Phase 8.1-8.2: 文档编写

## 预估工期

- P0 任务：约 8-10 小时
- P1 任务：约 6-8 小时
- P2 任务：约 4-6 小时

**总计：18-24 小时**
