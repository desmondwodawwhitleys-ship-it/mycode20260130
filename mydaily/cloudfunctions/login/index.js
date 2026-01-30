
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})
const db = cloud.database()
const TEAM_WHITELIST = [
  { _openid: 'temp_葛亮', name: '葛亮', role: 'admin', position: '网点主任' },
  { _openid: 'temp_杨帆', name: '杨帆', role: 'manager', position: '网点店长' },
  { _openid: 'temp_潘敏', name: '潘敏', role: 'manager', position: '运营主管' },
  { _openid: 'temp_韩宇', name: '韩宇', role: 'manager', position: '运营主管' },
  { _openid: 'temp_刘风雨', name: '刘风雨', role: 'member', position: '客服经理' },
  { _openid: 'temp_岳雨倩', name: '岳雨倩', role: 'member', position: '客服经理' },
  { _openid: 'temp_顾巧云', name: '顾巧云', role: 'member', position: '客服经理' },
  { _openid: 'temp_苏若彤', name: '苏若彤', role: 'member', position: '客服经理' },
  { _openid: 'temp_赵琪', name: '赵琪', role: 'member', position: '大堂经理' },
  { _openid: 'temp_岳玉翔', name: '岳玉翔', role: 'member', position: '大堂经理' },
  { _openid: 'temp_郭春雨', name: '郭春雨', role: 'member', position: '大堂经理' },
  { _openid: 'temp_卜晶晶', name: '卜晶晶', role: 'member', position: '个人客户经理' },
  { _openid: 'temp_朱勇衡', name: '朱勇衡', role: 'member', position: '个人客户经理' },
  { _openid: 'temp_陈馨雯', name: '陈馨雯', role: 'member', position: '普惠客户经理' },
  { _openid: 'temp_钟家建', name: '钟家建', role: 'member', position: '普惠客户经理' }
]
const MANAGERS = ['葛亮', '杨帆', '潘敏', '韩宇']
const EMPLOYEES = ['刘风雨', '岳雨倩', '顾巧云', '苏若彤', '赵琪', '岳玉翔', '郭春雨', '卜晶晶', '朱勇衡', '陈馨雯', '钟家建']
const TEAM_SECRET_KEY = '2026'

/**
 * 用户登录
 * 实现 OpenID 白名单自动识别 + 三权分立角色系统
 */
exports.main = async (event, context) => {
  const { userInfo, action, secretKey, memberData } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    if (action === 'verifySecretKey') {
      if (secretKey === TEAM_SECRET_KEY) {
        const member = memberData || { name: '新成员', role: 'member', position: '员工' }
        const roleToAssign = member.role === 'admin' || member.role === 'manager' ? 'member' : member.role
        
        TEAM_WHITELIST.push({
          _openid: openid,
          name: member.name,
          role: roleToAssign,
          position: member.position
        })
        await db.collection('users').where({ _openid: openid }).update({
          data: {
            realName: member.name,
            position: member.position,
            role: roleToAssign === 'admin' ? 0 : (roleToAssign === 'manager' ? 1 : 2),
            update_time: new Date().getTime()
          }
        })

        return {
          code: 0,
          message: '验证成功，已加入团队',
          data: { 
            isTeamMember: true, 
            ...member,
            role: roleToAssign
          }
        }
      } else {
        return {
          code: -1,
          message: '口令错误，无权限'
        }
      }
    }
    const userRes = await db.collection('users').where({
      _openid: openid
    }).get()
    let teamMember = TEAM_WHITELIST.find(m => m._openid === openid)
    if (!teamMember && userRes.data.length > 0) {
      const user = userRes.data[0]
      if (user.realName && user.realName !== '游客') {
        teamMember = TEAM_WHITELIST.find(m => m.name === user.realName)
      }
    }

    const isTeamMember = !!teamMember

    if (userRes.data.length > 0) {
      const user = userRes.data[0]
      if ((!user.avatar || user.avatar === '') && userInfo.avatarUrl) {
        await db.collection('users').doc(user._id).update({
          data: {
            avatar: userInfo.avatarUrl,
            updateTime: new Date().getTime()
          }
        })
        user.avatar = userInfo.avatarUrl
      }
      if (teamMember && (teamMember.role === 'admin' || teamMember.role === 'manager')) {
        await db.collection('users').doc(user._id).update({
          data: {
            realName: teamMember.name,
            position: teamMember.position,
            role: 1,
            updateTime: new Date().getTime()
          }
        })

        user.realName = teamMember.name
        user.position = teamMember.position
        user.role = 1
      }

      return {
        code: 0,
        message: '登录成功',
        data: {
          ...user,
          isTeamMember,
          teamInfo: teamMember || null
        }
      }
    } else {
      const newUser = {
        _openid: openid,
        nickName: userInfo.nickName || '游客',
        realName: '游客',
        avatar: userInfo.avatarUrl || '',
        position: '访客',
        role: 2,
        createTime: new Date().getTime(),
        updateTime: new Date().getTime()
      }

      const addRes = await db.collection('users').add({
        data: newUser
      })

      return {
        code: 0,
        message: '登录成功',
        data: {
          ...newUser,
          _id: addRes._id,
          isTeamMember,
          teamInfo: teamMember || null
        }
      }
    }
  } catch (err) {)
    return {
      code: -1,
      message: '登录失败',
      error: {
        message: err.message,
        errCode: err.errCode,
        errMsg: err.errMsg,
        stack: err.stack
      }
    }
  }
}
