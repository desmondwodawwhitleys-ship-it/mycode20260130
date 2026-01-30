/**
 * 小程序公共常量定义
 */

// 时间选择器 - 小时
const HOURS = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];

// 时间选择器 - 分钟
const MINUTES = ['00', '10', '20', '30', '40', '50'];

// 日历计划表单初始值
const DEFAULT_PLAN_FORM = {
  id: null,
  title: '',
  startTime: '08:00',
  endTime: '09:00',
  startPickerValue: [8, 0],
  endPickerValue: [9, 0],
  completed: false
};

// 员工白名单（包含姓名和职位）
const WHITELIST_EMPLOYEES = {
  '刘风雨': '客服经理',
  '岳雨倩': '客服经理',
  '顾巧云': '客服经理',
  '苏若彤': '客服经理',
  '赵琪': '大堂经理',
  '岳玉翔': '大堂经理',
  '郭春雨': '大堂经理',
  '卜晶晶': '个人客户经理',
  '朱勇衡': '个人客户经理',
  '陈馨雯': '普惠客户经理',
  '钟家建': '普惠客户经理'
};

// 员工姓名列表
const EMPLOYEE_NAMES = Object.keys(WHITELIST_EMPLOYEES);

// 职位分组
const POSITION_GROUPS = {
  '客服经理': ['刘风雨', '岳雨倩', '顾巧云', '苏若彤'],
  '大堂经理': ['赵琪', '岳玉翔', '郭春雨'],
  '个人客户经理': ['卜晶晶', '朱勇衡'],
  '普惠客户经理': ['陈馨雯', '钟家建']
};

// 存储键名
const STORAGE_KEYS = {
  ADMIN_DAILY_PLANS: 'admin_daily_plans',
  EMPLOYEE_DAILY_PLANS: 'employee_daily_plans',
  USER_INFO: 'userInfo'
};

module.exports = {
  HOURS,
  MINUTES,
  DEFAULT_PLAN_FORM,
  WHITELIST_EMPLOYEES,
  EMPLOYEE_NAMES,
  POSITION_GROUPS,
  STORAGE_KEYS
};
