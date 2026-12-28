"use client"

import { Pencil, Plus, Search, Trash2, X } from "lucide-react"
import { useMemo, useState } from "react"
import styles from "../admin.module.css"

export type AdminSection = "dashboard" | "configuration" | "pathway" | "guides" | "users" | "roles" | "doctors" | "compliance"
export type AdminPermission = "none" | "view" | "edit"

export type AdminRole = {
  id: string
  name: string
  description: string
  enabled: boolean
  permissions: Record<AdminSection, AdminPermission>
  canExportDashboard?: boolean
  canExportDoctors?: boolean
  canExportCompliance?: boolean
  protected?: boolean
}

export function canRoleExportDashboard(role?: AdminRole): boolean {
  return role?.enabled === true && (role.permissions.dashboard === "view" || role.permissions.dashboard === "edit") && role.canExportDashboard === true
}

export function canRoleExportDoctors(role?: AdminRole): boolean {
  return role?.enabled === true && (role.permissions.doctors === "view" || role.permissions.doctors === "edit") && role.canExportDoctors === true
}

export function canRoleExportCompliance(role?: AdminRole): boolean {
  return role?.enabled === true && role.permissions.compliance === "edit" && role.canExportCompliance === true
}

export type AdminUser = {
  id: number
  name: string
  email: string
  roleId: string
  enabled: boolean
  lastLogin: string
}

export const initialAdminUsers: AdminUser[] = [
  { id: 1, name: "林晓", email: "lin.xiao@example.com", roleId: "super-admin", enabled: true, lastLogin: "今天 09:32" },
  { id: 2, name: "周宁", email: "zhou.ning@example.com", roleId: "medical-ops", enabled: true, lastLogin: "昨天 17:46" },
  { id: 3, name: "陈思", email: "chen.si@example.com", roleId: "content-editor", enabled: false, lastLogin: "2026-08-28" },
  { id: 4, name: "演示查看者", email: "viewer@example.com", roleId: "viewer", enabled: true, lastLogin: "—" },
]

const emptyUser: Omit<AdminUser, "id" | "lastLogin"> = { name: "", email: "", roleId: "medical-ops", enabled: true }

export function UserManagement({ users, setUsers, roles, notify }: { users: AdminUser[]; setUsers: React.Dispatch<React.SetStateAction<AdminUser[]>>; roles: AdminRole[]; notify: (message: string) => void }) {
  const [query, setQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState(emptyUser)

  const visibleUsers = useMemo(() => users.filter((user) => {
    const matchesQuery = `${user.name}${user.email}`.toLowerCase().includes(query.toLowerCase())
    const matchesRole = roleFilter === "all" || user.roleId === roleFilter
    const matchesStatus = statusFilter === "all" || (statusFilter === "enabled" ? user.enabled : !user.enabled)
    return matchesQuery && matchesRole && matchesStatus
  }), [users, query, roleFilter, statusFilter])

  const openCreate = () => {
    setEditingId(0)
    setDraft({ ...emptyUser, roleId: roles.find((role) => role.enabled)?.id ?? "" })
  }

  const openEdit = (user: AdminUser) => {
    setEditingId(user.id)
    setDraft({ name: user.name, email: user.email, roleId: user.roleId, enabled: user.enabled })
  }

  const save = () => {
    const normalizedEmail = draft.email.trim().toLowerCase()
    if (!draft.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      notify("请填写姓名和有效邮箱")
      return
    }
    if (users.some((user) => user.id !== editingId && user.email.toLowerCase() === normalizedEmail)) {
      notify("该邮箱已关联后台账号")
      return
    }
    if (!roles.some((role) => role.id === draft.roleId && role.enabled)) {
      notify("请选择已启用的角色")
      return
    }
    if (editingId === 1 && (!draft.enabled || draft.roleId !== "super-admin")) {
      notify("当前超级管理员账号不可停用或降权")
      return
    }
    const normalizedDraft = { ...draft, name: draft.name.trim(), email: normalizedEmail }
    if (editingId === 0) {
      const id = Math.max(0, ...users.map((user) => user.id)) + 1
      setUsers((current) => [...current, { id, ...normalizedDraft, lastLogin: "尚未登录" }])
      notify("后台账号已创建")
    } else {
      setUsers((current) => current.map((user) => user.id === editingId ? { ...user, ...normalizedDraft } : user))
      notify("后台账号已更新")
    }
    setEditingId(null)
  }

  const roleName = (roleId: string) => roles.find((role) => role.id === roleId)?.name ?? "未分配"

  return <div className={styles.stack}>
    <section className={styles.pageHeading}><div><h1>后台账号管理</h1><p>管理可访问后台的账号及所属角色。</p></div><button type="button" className={styles.primaryButton} onClick={openCreate}><Plus size={16}/>新增账号</button></section>
    <section className={styles.toolbar}>
      <label className={styles.searchField}><Search size={15}/><input maxLength={100} value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="搜索姓名或邮箱"/></label>
      <select value={roleFilter} onChange={(event)=>setRoleFilter(event.target.value)} aria-label="按角色筛选"><option value="all">全部角色</option>{roles.map((role)=><option key={role.id} value={role.id}>{role.name}</option>)}</select>
      <select value={statusFilter} onChange={(event)=>setStatusFilter(event.target.value)} aria-label="按状态筛选"><option value="all">全部状态</option><option value="enabled">已启用</option><option value="disabled">已停用</option></select>
      <span>共 {visibleUsers.length} 个账号</span>
    </section>
    <section className={styles.dataTable}>
      <div className={styles.userTableHead}><span>用户</span><span>角色</span><span>状态</span><span>最近登录</span><span>操作</span></div>
      {visibleUsers.map((user)=><article className={styles.userRow} key={user.id}>
        <div className={styles.userIdentity}><b>{user.name.slice(0,1)}</b><span><strong>{user.name}</strong><small>{user.email}</small></span></div>
        <span className={styles.rolePill}>{roleName(user.roleId)}</span>
        <button type="button" disabled={user.id===1} className={`${styles.statusButton} ${user.enabled?styles.statusEnabled:""}`} onClick={()=>{if(!window.confirm(`确认${user.enabled?"停用":"启用"}账号“${user.name}”吗？`))return;setUsers((current)=>current.map((entry)=>entry.id===user.id?{...entry,enabled:!entry.enabled}:entry));notify(`账号已${user.enabled?"停用":"启用"}`)}}>{user.enabled?"已启用":"已停用"}</button>
        <span className={styles.lastLogin}>{user.lastLogin}</span>
        <div className={styles.rowActions}><button type="button" aria-label={`编辑${user.name}`} onClick={()=>openEdit(user)}><Pencil size={15}/></button><button type="button" disabled={user.id===1} aria-label={`删除${user.name}`} onClick={()=>{if(!window.confirm(`确认删除后台账号“${user.name}”吗？`))return;setUsers((current)=>current.filter((entry)=>entry.id!==user.id));notify("后台账号已删除")}}><Trash2 size={15}/></button></div>
      </article>)}
      {visibleUsers.length===0?<div className={styles.emptyState}>没有符合条件的后台账号</div>:null}
    </section>
    {editingId!==null?<div className={styles.modalBackdrop} role="presentation" onMouseDown={()=>setEditingId(null)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="user-editor-title" onMouseDown={(event)=>event.stopPropagation()}><div className={styles.modalHeader}><h2 id="user-editor-title">{editingId===0?"新增账号":"编辑账号"}</h2><button type="button" aria-label="关闭" onClick={()=>setEditingId(null)}><X size={18}/></button></div><div className={styles.modalBody}><label>姓名<input maxLength={50} value={draft.name} onChange={(event)=>setDraft((current)=>({...current,name:event.target.value}))}/></label><label>邮箱<input type="email" maxLength={254} value={draft.email} onChange={(event)=>setDraft((current)=>({...current,email:event.target.value}))}/></label><label>角色<select value={draft.roleId} onChange={(event)=>setDraft((current)=>({...current,roleId:event.target.value}))}>{roles.filter((role)=>role.enabled).map((role)=><option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className={styles.checkRow}><input type="checkbox" checked={draft.enabled} disabled={editingId===1} onChange={()=>setDraft((current)=>({...current,enabled:!current.enabled}))}/> 启用该账号</label></div><div className={styles.modalFooter}><button type="button" className={styles.secondaryButton} onClick={()=>setEditingId(null)}>取消</button><button type="button" className={styles.primaryButton} onClick={save}>保存</button></div></section></div>:null}
  </div>
}
