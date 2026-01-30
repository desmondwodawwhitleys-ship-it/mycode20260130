﻿
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const EMPLOYEE_BINDINGS = {
  '葛亮': { openid: null, password: '4321', position: '网点主任', role: 1 },
  '杨帆': { openid: null, password: '4321', position: '网点店长', role: 1 },
  '潘敏': { openid: null, password: '4321', position: '运营主管', role: 1 },
  '韩宇': { openid: null, password: '4321', position: '运营主管', role: 1 },
  '刘风雨': { openid: null, password: '123456', position: '客服经理', role: 0 },
  '岳雨倩': { openid: null, password: '123456', position: '客服经理', role: 0 },
  '顾巧云': { openid: null, password: '123456', position: '客服经理', role: 0 },
  '苏若彤': { openid: null, password: '123456', position: '客服经理', role: 0 },
  '赵琪': { openid: null, password: '123456', position: '大堂经理', role: 0 },
  '岳玉翔': { openid: null, password: '123456', position: '大堂经理', role: 0 },
  '郭春雨': { openid: null, password: '123456', position: '大堂经理', role: 0 },
  '卜晶晶': { openid: null, password: '123456', position: '个人客户经理', role: 0 },
  '朱勇衡': { openid: null, password: '123456', position: '个人客户经理', role: 0 },
  '陈馨雯': { openid: null, password: '123456', position: '普惠客户经理', role: 0 },
  '钟家建': { openid: null, password: '123456', position: '普惠客户经理', role: 0 }
}

/**
 * 员工登录（带密码验证）
 * 1. 首次登录：绑定 openid，输入姓名和密码
 * 2. 再次登录：验证 openid 绑定的员工，输入密码验证
 * 3. 开发模式：允许覆盖绑定，方便切换员工测试
 */
exports.main = async (event, context) => {
  const { action, realName, password, userInfo, devMode } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  try {
    if (action === 'bindEmployee') {
      const employeeInfo = EMPLOYEE_BINDINGS[realName]
      if (!employeeInfo) {
        return {
          code: -1,
          message: '员工姓名不存在'
        }
      }
      if (password !== employeeInfo.password) {
        return {
          code: -2,
          message: '密码错误'
        }
      }
      const existingBinding = await db.collection('users').where({
        realName: realName,
        role: employeeInfo.role
      }).get()
      const activeBindings = existingBinding.data.filter(u => u.role !== 2 && u.realName !== '游客')

      if (activeBindings.length > 0) {
        const existingOpenid = activeBindings[0]._openid
        if (!devMode && employeeInfo.role !== 1) {
          if (existingOpenid !== openid) {
            return {
              code: -3,
              message: '该员工已被绑定，请使用原微信号登录'
            }
          }
        } else if (devMode) {
          await db.collection('users').doc(activeBindings[0]._id).update({
            data: {
              realName: '游客',
              position: '访客',
              role: 2,
              isTeamMember: false,
              updateTime: new Date().getTime()
            }
          })
        }
      }
        const currentUserRes = await db.collection('users').where({
          _openid: openid
        }).get()
        if (currentUserRes.data.length > 1) {
          for (const currentUser of currentUserRes.data) {
            if (currentUser.realName && currentUser.realName !== '游客') {
              await db.collection('users').doc(currentUser._id).update({
                data: {
                  realName: '游客',
                  position: '访客',
                  role: 2,
                  isTeamMember: false,
                  updateTime: new Date().getTime()
                }
              })
            }
          }
        }

      if (currentUserRes.data.length > 0) {
        await db.collection('users').doc(currentUserRes.data[0]._id).update({
          data: {
            realName: realName,
            position: employeeInfo.position,
            role: employeeInfo.role,
            isTeamMember: true,
            updateTime: new Date().getTime()
          }
        })
      } else {
        await db.collection('users').add({
          data: {
            _openid: openid,
            realName: realName,
            position: employeeInfo.position,
            role: employeeInfo.role,
            isTeamMember: true,
            createTime: new Date().getTime(),
            updateTime: new Date().getTime()
          }
        })
      }

      return {
        code: 0,
        message: '绑定成功',
        data: {
          realName: realName,
          position: employeeInfo.position,
          role: employeeInfo.role,
          isTeamMember: true
        }
      }
    }
    if (action === 'loginWithPassword') {
      const userRes = await db.collection('users').where({
        _openid: openid
      }).get()

      if (userRes.data.length === 0) {
        return {
          code: -1,
          message: '请先绑定员工身份'
        }
      }

      const user = userRes.data[0]
      if (user.role === 2 || !user.realName || user.realName === '游客') {
        return {
          code: -2,
          message: '请先绑定员工身份',
          needBind: true
        }
      }
      const employeeInfo = EMPLOYEE_BINDINGS[user.realName]
      if (!employeeInfo || password !== employeeInfo.password) {
        return {
          code: -3,
          message: '密码错误'
        }
      }

      return {
        code: 0,
        message: '登录成功',
        data: {
          ...user,
          isTeamMember: true
        }
      }
    }
    const userRes = await db.collection('users').where({
      _openid: openid
    }).get()

    if (userRes.data.length > 0) {
      const user = userRes.data[0]
      return {
        code: 0,
        message: '查询成功',
        data: {
          _id: user._id,
          _openid: user._openid,
          nickName: user.nickName,
          avatar: user.avatar,
          name: user.name,
          realName: user.realName,
          position: user.position,
          role: user.role,
          isTeamMember: user.isTeamMember,
          createTime: user.createTime,
          updateTime: user.updateTime
        }
      }
    }
    const newUser = {
      _openid: openid,
      nickName: userInfo?.nickName || '游客',
      realName: '游客',
      avatar: userInfo?.avatarUrl || '',
      position: '访客',
      role: 2,
      isTeamMember: false,
      createTime: new Date().getTime(),
      updateTime: new Date().getTime()
    }

    const addRes = await db.collection('users').add({
      data: newUser
    })

    return {
      code: 0,
      message: '新用户创建成功',
      data: {
        ...newUser,
        _id: addRes._id
      }
    }

  } catch (err) {
    return {
      code: -99,
      message: '系统错误',
      error: err.message
    }
  }
}
