"use client"

import { Pencil, Plus, ShieldCheck, Trash2, X } from "lucide-react"
import { useState } from "react"
import styles from "../admin.module.css"
import type { AdminRole, AdminUser } from "./user-management"

const permissionMenus = [
  ["dashboard", "数据看板"],
  ["assessment", "指标配置"],
  ["content", "结果内容"],
  ["pathway", "诊疗路径管理"],
  ["guides", "指南管理"],
  ["users", "后台账号管理"],
  ["roles", "角色管理"],
] as const

const allEditPermissions = Object.fromEntries(permissionMenus.map(([id]) => [id, "edit"])) as AdminRole["permissions"]

export const initialAdminRoles: AdminRole[] = [
  { id: "super-admin", name: "超级管理员", description: "拥有后台全部查看和编辑权限", enabled: true, permissions: allEditPermissions, protected: true },
  { id: "medical-ops", name: "医学运营", description: "维护医学规则、结果内容、诊疗路径管理和指南", enabled: true, permissions: { dashboard: "view", assessment: "edit", content: "edit", pathway: "edit", guides: "edit", users: "none", roles: "none" } },
  { id: "content-editor", name: "内容编辑", description: "查看规则并维护结果内容", enabled: true, permissions: { dashboard: "view", assessment: "view", content: "edit", pathway: "view", guides: "view", users: "none", roles: "none" } },
]

const emptyRole: Omit<AdminRole, "id"> = {
  name: "",
  description: "",
  enabled: true,
  permissions: Object.fromEntries(permissionMenus.map(([id]) => [id, "none"])) as AdminRole["permissions"],
}

export function RoleManagement({ roles, setRoles, users, notify }: { roles: AdminRole[]; setRoles: React.Dispatch<React.SetStateAction<AdminRole[]>>; users: AdminUser[]; notify: (message: string) => void }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Omit<AdminRole, "id">>(emptyRole)

  const openCreate = () => {
    setEditingId("new")
    setDraft({ ...emptyRole, permissions: { ...emptyRole.permissions } })
  }

  const openEdit = (role: AdminRole) => {
    setEditingId(role.id)
    setDraft({ name: role.name, description: role.description, enabled: role.enabled, permissions: { ...role.permissions }, protected: role.protected })
  }

  const save = () => {
    const normalizedName = draft.name.trim()
    if (!normalizedName) {
      notify("请填写角色名称")
      return
    }
    if (roles.some((role) => role.id !== editingId && role.name === normalizedName)) {
      notify("角色名称已存在")
      return
    }
    const normalizedDraft = { ...draft, name: normalizedName, description: draft.description.trim() }
    if (editingId === "new") {
      const id = `role-${Date.now()}`
      setRoles((current) => [...current, { id, ...normalizedDraft }])
      notify("角色已创建")
    } else {
      setRoles((current) => current.map((role) => role.id === editingId ? { ...role, ...normalizedDraft } : role))
      notify("角色已更新")
    }
    setEditingId(null)
  }

  const removeRole = (role: AdminRole) => {
    const usage = users.filter((user) => user.roleId === role.id).length
    if (role.protected) {
      notify("超级管理员不可删除")
      return
    }
    if (usage > 0) {
      notify(`该角色关联${usage}个账号，请先调整账号角色`)
      return
    }
    if (!window.confirm(`确认删除角色“${role.name}”吗？`)) return
    setRoles((current) => current.filter((entry) => entry.id !== role.id))
    notify("角色已删除")
  }

  const updatePermission = (menuId: string, permission: "none" | "view" | "edit") => setDraft((current) => ({ ...current, permissions: { ...current.permissions, [menuId]: permission } }))

  return <div className={styles.stack}>
    <section className={styles.pageHeading}><div><h1>角色管理</h1><p>配置后台角色及固定菜单的查看、编辑权限。</p></div><button type="button" className={styles.primaryButton} onClick={openCreate}><Plus size={16}/>新增角色</button></section>
    <section className={styles.roleGrid}>{roles.map((role) => {
      const usage = users.filter((user) => user.roleId === role.id).length
      const granted = Object.values(role.permissions).filter((permission) => permission !== "none").length
      return <article key={role.id} className={styles.roleCard}><div className={styles.roleCardTop}><div className={styles.roleIcon}><ShieldCheck size={19}/></div><span className={role.enabled?styles.enabledBadge:styles.disabledBadge}>{role.enabled?"已启用":"已停用"}</span></div><h2>{role.name}</h2><p>{role.description}</p><div className={styles.roleStats}><span><strong>{usage}</strong>关联账号</span><span><strong>{granted}</strong>菜单权限</span></div><div className={styles.roleActions}><button type="button" onClick={()=>openEdit(role)}><Pencil size={14}/>编辑</button><button type="button" disabled={role.protected} onClick={()=>removeRole(role)}><Trash2 size={14}/>删除</button></div></article>
    })}</section>
    {editingId!==null?<div className={styles.modalBackdrop} role="presentation" onMouseDown={()=>setEditingId(null)}><section className={`${styles.modal} ${styles.roleModal}`} role="dialog" aria-modal="true" aria-labelledby="role-editor-title" onMouseDown={(event)=>event.stopPropagation()}><div className={styles.modalHeader}><h2 id="role-editor-title">{editingId==="new"?"新增角色":"编辑角色"}</h2><button type="button" aria-label="关闭" onClick={()=>setEditingId(null)}><X size={18}/></button></div><div className={styles.modalBody}><label>角色名称<input maxLength={30} value={draft.name} disabled={draft.protected} onChange={(event)=>setDraft((current)=>({...current,name:event.target.value}))}/></label><label>角色说明<textarea maxLength={200} value={draft.description} onChange={(event)=>setDraft((current)=>({...current,description:event.target.value}))}/></label><label className={styles.checkRow}><input type="checkbox" checked={draft.enabled} disabled={draft.protected} onChange={()=>setDraft((current)=>({...current,enabled:!current.enabled}))}/> 启用该角色</label><div className={styles.permissionSection}><span>菜单权限</span><div className={styles.permissionTable}><div><b>菜单</b><b>无权限</b><b>仅查看</b><b>可编辑</b></div>{permissionMenus.map(([id,label])=><div key={id}><strong>{label}</strong>{(["none","view","edit"] as const).map((permission)=><label key={permission}><input type="radio" name={`permission-${id}`} value={permission} checked={draft.protected?permission==="edit":draft.permissions[id]===permission} disabled={draft.protected} onChange={()=>updatePermission(id,permission)}/></label>)}</div>)}</div></div></div><div className={styles.modalFooter}><button type="button" className={styles.secondaryButton} onClick={()=>setEditingId(null)}>取消</button><button type="button" className={styles.primaryButton} onClick={save}>保存</button></div></section></div>:null}
  </div>
}
