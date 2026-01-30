# Users 集合设计文档

## 集合概述
`users` 集合用于存储小程序的所有用户信息，包括员工和管理员。

## 集合字段说明

| 字段名 | 类型 | 必填 | 说明 | 示例值 |
|--------|------|------|------|--------|
| `_id` | String | 是 | 文档ID（自动生成） | 系统生成 |
| `_openid` | String | 是 | 用户唯一标识 | o6zAJs8Ou-2y-aLYajrvVGZ1kJD0 |
| `nickName` | String | 是 | 微信昵称 | 刘风雨 |
| `avatarUrl` | String | 否 | 头像URL | https://... |
| `realName` | String | 是 | 真实姓名 | 刘风雨 |
| `position` | String | 是 | 岗位 | 客服经理 |
| `role` | String | 是 | 角色 | employee / admin |
| `createTime` | Number | 是 | 创建时间戳 | 1736848800000 |
| `updateTime` | Number | 是 | 更新时间戳 | 1736848800000 |

## 岗位枚举值

| 岗位名称 | 岗位代码 | 说明 |
|----------|----------|------|
| 客服经理 | customerService | 负责客户服务工作 |
| 大堂经理 | lobbyManager | 负责大堂接待工作 |
| 个人客户经理 | personalManager | 负责个人客户业务 |
| 普惠客户经理 | puhuiManager | 负责普惠金融业务 |
| 管理员 | admin | 系统管理人员 |

## 角色枚举值

| 角色名称 | 角色代码 | 权限说明 |
|----------|----------|----------|
| 管理员 | admin | 查看所有数据、打分、发布待办等 |
| 员工 | employee | 只能查看和填报自己的数据 |

## 初始员工数据

### 管理员（4人）
| 姓名 | 岗位 | 角色 |
|------|------|------|
| 葛亮 | 管理员 | admin |
| 韩宇 | 管理员 | admin |
| 杨帆 | 管理员 | admin |
| 潘敏 | 管理员 | admin |

### 客服经理（4人）
| 姓名 | 岗位 | 角色 |
|------|------|------|
| 刘风雨 | 客服经理 | employee |
| 岳雨倩 | 客服经理 | employee |
| 顾巧云 | 客服经理 | employee |
| 苏若彤 | 客服经理 | employee |

### 大堂经理（3人）
| 姓名 | 岗位 | 角色 |
|------|------|------|
| 赵琪 | 大堂经理 | employee |
| 岳雨翔 | 大堂经理 | employee |
| 郭春雨 | 大堂经理 | employee |

### 个人客户经理（2人）
| 姓名 | 岗位 | 角色 |
|------|------|------|
| 卜晶晶 | 个人客户经理 | employee |
| 朱勇衡 | 个人客户经理 | employee |

### 普惠客户经理（2人）
| 姓名 | 岗位 | 角色 |
|------|------|------|
| 陈馨雯 | 普惠客户经理 | employee |
| 钟家建 | 普惠客户经理 | employee |

**总计：15人（4管理员 + 11员工）**

## 权限设置

建议在 CloudBase 控制台设置集合权限为：
- **权限模式**：所有用户可读，仅创建者可写

**原因**：
- 管理员需要查看所有员工信息
- 员工需要查看其他员工信息（如排名展示）
- 用户只能更新自己的信息

## 数据查询示例

### 查询所有员工
```javascript
const db = wx.cloud.database();
const res = await db.collection('users')
  .where({ role: 'employee' })
  .orderBy('position', 'asc')
  .get();
```

### 查询特定岗位员工
```javascript
const res = await db.collection('users')
  .where({
    role: 'employee',
    position: '客服经理'
  })
  .get();
```

### 按姓名查询员工
```javascript
const res = await db.collection('users')
  .where({ realName: '刘风雨' })
  .get();
```

## 注意事项

1. **openid 更新机制**：员工首次登录时，系统会根据真实姓名匹配，将临时 openid 更新为真实 openid
2. **岗位不可随意修改**：岗位变更需管理员审核
3. **时间戳字段**：createTime 和 updateTime 使用毫秒级时间戳
4. **数据备份**：建议定期备份用户数据
