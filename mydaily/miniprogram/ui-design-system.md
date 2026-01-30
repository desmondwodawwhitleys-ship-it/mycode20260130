# TeamFlow 极简UI设计系统 V3.1

## 设计理念

**克制、留白、清晰**

融合两大设计语言精髓：
- **苹果官网极简美学**：大面积留白、纯白背景、精致排版
- **工行官网现代感**：工行红点缀、专业配色、高效信息传递

**核心原则**：
- 去除所有不必要的装饰和渐变
- 纯白背景 + 红黑灰三色
- 大量留白，突出内容
- 简洁圆角，无过度设计

---

## 一、色彩体系（极简三色）

### 主视觉色（仅作点缀）
```
--icbc-red: #D92121        // 工行标准红 - 仅用于按钮、高亮、重要信息
```

### 文字色（纯黑白灰）
```
--text-primary: #000000     // 一级正文 - 纯黑
--text-secondary: #666666   // 二级辅助 - 中灰
--text-tertiary: #999999    // 提示/小字 - 浅灰
--text-disabled: #CCCCCC    // 禁用态
--text-white: #FFFFFF
```

### 功能色（纯色无渐变）
```
--success-color: #34C759    // 苹果绿 - 成功
--warning-color: #FF9500    // 苹果橙 - 警告
--error-color: #FF3B30      // 苹果红 - 错误
--info-color: #007AFF       // 苹果蓝 - 信息
```

### 背景/分割色（纯白极简）
```
--bg-primary: #FFFFFF       // 主背景 - 纯白
--bg-secondary: #F5F5F7     // 全局底色 - 苹果灰
--bg-tertiary: #FAFAFA      // 次级背景
--border-color: #E5E5E5      // 模块分割线/边框 - 极浅灰
```

---

## 二、字号体系（苹果呼吸感）

| 变量名 | 值 | 用途 |
|--------|---|------|
| `--font-size-h1` | 44rpx (22px) | 大标题 |
| `--font-size-h2` | 40rpx (20px) | 主标题 |
| `--font-size-h3` | 36rpx (18px) | 副标题 |
| `--font-size-body` | 32rpx (16px) | 一级正文 |
| `--font-size-secondary` | 28rpx (14px) | 二级辅助 |
| `--font-size-small` | 24rpx (12px) | 提示/小字 |

### 行高（呼吸感）
```
--line-height-title: 52rpx   // 标题行高 1.18
--line-height-body: 48rpx     // 正文行高 1.5
--line-height-secondary: 40rpx // 辅助行高 1.43
--line-height-small: 36rpx    // 小字行高 1.5
```

### 字体粗细（苹果式层次）
```
--font-weight-normal: 400      // 正文
--font-weight-medium: 500      // 强调
--font-weight-semibold: 600    // 小标题
--font-weight-bold: 700       // 主标题
```

---

## 三、圆角规范（极简圆角）

| 变量名 | 值 | 用途 |
|--------|---|------|
| `--radius-sm` | 12rpx (6px) | 小元素：按钮、输入框 |
| `--radius-md` | 16rpx (8px) | 中等元素：卡片 |
| `--radius-lg` | 20rpx (10px) | 大元素：模块 |
| `--radius-circle` | 50% | 圆形元素 |

---

## 四、阴影系统（极简层次）

```css
--shadow-xs: 0 1rpx 3rpx rgba(0, 0, 0, 0.04)
--shadow-sm: 0 2rpx 8rpx rgba(0, 0, 0, 0.06)
--shadow-md: 0 4rpx 16rpx rgba(0, 0, 0, 0.08)
--shadow-lg: 0 8rpx 32rpx rgba(0, 0, 0, 0.12)
```

---

## 五、间距系统（大留白设计）

```css
--spacing-xs: 8rpx    // 超小间距
--spacing-sm: 16rpx   // 小间距
--spacing-md: 24rpx   // 中间距
--spacing-lg: 32rpx   // 大间距
--spacing-xl: 48rpx   // 超大间距
--spacing-xxl: 64rpx  // 极大间距
```

---

## 六、动效系统（iOS丝滑）

### 时长
```css
--duration-fast: 0.2s
--duration-normal: 0.3s
--duration-slow: 0.5s
```

### 缓动曲线（iOS标准）
```css
--ease-ios: cubic-bezier(0.25, 0.1, 0.25, 1)
```

### 常用过渡
```css
--transition-smooth: all var(--duration-normal) var(--ease-ios);
```

---

## 七、核心组件设计规范

### 1. 卡片系统（纯白简约）

```html
<view class="card">
  <!-- 内容 -->
</view>
```

**关键特性**：
- 纯白背景（`#FFFFFF`）
- 细边框（`#E5E5E5`）
- 轻微阴影（`0 2rpx 8rpx`）
- 适度圆角（16rpx）
- 点击时变色（`#FAFAFA`）

### 2. 按钮系统（工行红点缀）

```html
<button class="btn">按钮文字</button>
<button class="btn btn-outline">描边按钮</button>
<button class="btn btn-ghost">幽灵按钮</button>
```

**关键特性**：
- 主按钮：工行红背景 + 白色文字
- 描边按钮：白色背景 + 工行红边框
- 幽灵按钮：浅灰背景 + 黑色文字
- 点击时轻微缩放（0.96）

### 3. 列表项（清晰简约）

```html
<view class="list-item">
  <!-- 内容 -->
</view>
```

**关键特性**：
- 纯白背景
- 细边框
- 点击时浅灰背景
- 无额外装饰

### 4. 排名列表（简约白卡）

```html
<view class="rank-item {{isMe ? 'me' : ''}}">
  <view class="rank-badge">{{rank}}</view>
  <image class="user-avatar" src="{{avatar}}"></image>
  <view class="user-detail">
    <text class="user-name">{{name}}</text>
  </view>
  <view class="user-score">{{score}}</view>
</view>
```

**关键特性**：
- 前三名纯色徽章（金/银/铜）
- 自己排名工行红边框
- 无装饰、无动画
- 清晰的信息层级

### 5. 待办列表（极简风格）

```html
<view class="todo-item">
  <text class="todo-text">{{content}}</text>
  <text class="todo-time">{{time}}</text>
</view>
```

**关键特性**：
- 浅灰背景（`#F5F5F7`）
- 工行红时间标签
- 点击时变色
- 无装饰元素

### 6. 进度条（简洁风格）

```html
<view class="progress-bar-container">
  <view class="progress-fill" style="width: 50%"></view>
</view>
```

**关键特性**：
- 浅灰轨道（`#E5E5E5`）
- 工行红进度
- 圆角设计
- 无动画效果

---

## 八、动效库（极简动效）

### 淡入
```css
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
```

### 上滑淡入
```css
@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(40rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
```

---

## 九、应用页面示例

### 首页（index）
- 背景：纯白
- 头部：白色卡片 + 简约阴影
- 待办：浅灰卡片 + 纯色标签
- 日历：纯白背景 + 工行红高亮

### 展示页（display）
- 排名：白色卡片列表 + 纯色徽章
- 进度：简洁进度条
- 产品：白色网格卡片

### 填报页（report）
- 表单：简约输入框
- 按钮：工行红主按钮
- 确认：白色弹窗

---

## 十、设计检查清单

### 视觉检查
- [ ] 主色调为工行红 #D92121（仅作点缀）
- [ ] 背景为纯白/浅灰
- [ ] 圆角适度（12-20rpx）
- [ ] 阴影轻微
- [ ] 无装饰元素

### 色彩检查
- [ ] 无渐变色
- [ ] 无粉色/紫色
- [ ] 无复杂配色
- [ ] 仅使用红/黑/灰三色

### 交互检查
- [ ] 按钮有点击反馈
- [ ] 过渡平滑
- [ ] 无多余动画
- [ ] 重要信息清晰

### 可读性检查
- [ ] 字号层次分明
- [ ] 行高舒适
- [ ] 对比度充足
- [ ] 间距充足

---

## 十一、维护指南

### 更新样式
1. 使用纯色，避免渐变
2. 工行红仅用于点缀
3. 保持大量留白
4. 避免装饰元素

### 新增组件
1. 参考极简设计
2. 纯白背景优先
3. 适度圆角
4. 轻微阴影

### 禁止事项
- ❌ 禁止使用粉色/紫色
- ❌ 禁止使用渐变色
- ❌ 禁止过度装饰
- ❌ 禁止复杂动画
- ❌ 禁止毛玻璃效果

---

**设计系统版本**: V3.1
**最后更新**: 2026-01-26
**维护团队**: TeamFlow Design Team
**核心理念**: 极简、克制、清晰
