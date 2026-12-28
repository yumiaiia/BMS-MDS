"use client"

import { Pencil, Plus, ShieldCheck, Trash2, X } from "lucide-react"
import { useState } from "react"
import styles from "../admin.module.css"
import type { AdminPermission, AdminRole, AdminSection, AdminUser } from "./user-management"

const permissionMenus = {
  dashboard: "数据看板",
  configuration: "页面配置",
  pathway: "诊疗路径管理",
  guides: "指南管理",
  users: "后台账号管理",
  roles: "角色管理",
  doctors: "医生用户管理",
  compliance: "合规记录",
} satisfies Record<AdminSection, string>
const sectionIds = Object.keys(permissionMenus) as AdminSection[]
const permissionLevels = { none: "无权限", view: "仅查看", edit: "可编辑" } satisfies Record<AdminPermission, string>
const permissionIds = Object.keys(permissionLevels) as AdminPermission[]

function uniformPermissions(level: AdminPermission): AdminRole["permissions"] {
  return { dashboard: level, configuration: level, pathway: level, guides: level, users: level, roles: level, doctors: level, compliance: level }
}

const noPermissions = uniformPermissions("none")

export const initialAdminRoles: AdminRole[] = [
  { id: "super-admin", name: "超级管理员", description: "拥有后台全部查看、编辑和导出权限", enabled: true, permissions: uniformPermissions("edit"), canExportDashboard: true, canExportDoctors: true, canExportCompliance: true, protected: true },
  { id: "medical-ops", name: "医学运营", description: "维护医学规则、结果内容、诊疗路径管理和指南", enabled: true, permissions: { ...noPermissions, dashboard: "view", configuration: "edit", pathway: "edit", guides: "edit" }, canExportDashboard: false, canExportDoctors: false, canExportCompliance: false },
  { id: "content-editor", name: "内容编辑", description: "查看规则并维护结果内容", enabled: true, permissions: { ...noPermissions, dashboard: "view", configuration: "edit", pathway: "view", guides: "view" }, canExportDashboard: false, canExportDoctors: false, canExportCompliance: false },
  { id: "viewer", name: "查看者", description: "仅查看医生用户和合规记录，不可导出", enabled: true, permissions: { ...noPermissions, doctors: "view", compliance: "view" }, canExportDashboard: false, canExportDoctors: false, canExportCompliance: false },
]

const emptyRole: Omit<AdminRole, "id"> = {
  name: "",
  description: "",
  enabled: true,
  permissions: noPermissions,
  canExportDashboard: false,
  canExportDoctors: false,
  canExportCompliance: false,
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
    const permissions = { ...(role.protected ? uniformPermissions("edit") : noPermissions), ...role.permissions }
    setDraft({
      name: role.name,
      description: role.description,
      enabled: role.enabled,
      permissions,
      canExportDashboard: role.protected === true || (permissions.dashboard !== "none" && role.canExportDashboard === true),
      canExportDoctors: role.protected === true || (permissions.doctors !== "none" && role.canExportDoctors === true),
      canExportCompliance: role.protected || (role.permissions.compliance === "edit" && role.canExportCompliance === true),
      protected: role.protected,
    })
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
    const normalizedDraft = {
      ...draft,
      name: normalizedName,
      description: draft.description.trim(),
      canExportDashboard: draft.protected === true || (draft.permissions.dashboard !== "none" && draft.canExportDashboard === true),
      canExportDoctors: draft.protected === true || (draft.permissions.doctors !== "none" && draft.canExportDoctors === true),
      canExportCompliance: draft.protected === true || (draft.permissions.compliance === "edit" && draft.canExportCompliance === true),
    }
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

  const updatePermission = (menuId: AdminSection, permission: AdminPermission) => setDraft((current) => ({
    ...current,
    permissions: { ...current.permissions, [menuId]: permission },
    canExportDashboard: menuId === "dashboard" && permission === "none" ? false : current.canExportDashboard,
    canExportDoctors: menuId === "doctors" && permission === "none" ? false : current.canExportDoctors,
    canExportCompliance: menuId === "compliance" && permission !== "edit" ? false : current.canExportCompliance,
  }))
  const canGrantDashboardExport = !draft.protected && draft.permissions.dashboard !== "none"
  const canGrantDoctorsExport = !draft.protected && draft.permissions.doctors !== "none"
  const canGrantExport = !draft.protected && draft.permissions.compliance === "edit"

  return <div className={styles.stack}>
    <section className={styles.pageHeading}><div><h1>角色管理</h1><p>配置后台角色及固定菜单的查看、编辑权限。</p></div><button type="button" className={styles.primaryButton} onClick={openCreate}><Plus size={16}/>新增角色</button></section>
    <section className={styles.roleGrid}>{roles.map((role) => {
      const usage = users.filter((user) => user.roleId === role.id).length
      const granted = Object.values(role.permissions).filter((permission) => permission !== "none").length
      return <article key={role.id} className={styles.roleCard}><div className={styles.roleCardTop}><div className={styles.roleIcon}><ShieldCheck size={19}/></div><span className={role.enabled?styles.enabledBadge:styles.disabledBadge}>{role.enabled?"已启用":"已停用"}</span></div><h2>{role.name}</h2><p>{role.description}</p><div className={styles.roleStats}><span><strong>{usage}</strong>关联账号</span><span><strong>{granted}</strong>菜单权限</span></div><div className={styles.roleActions}><button type="button" onClick={()=>openEdit(role)}><Pencil size={14}/>编辑</button><button type="button" disabled={role.protected} onClick={()=>removeRole(role)}><Trash2 size={14}/>删除</button></div></article>
    })}</section>
    {editingId !== null ? <div className={styles.modalBackdrop} role="presentation" onMouseDown={() => setEditingId(null)}>
      <section className={`${styles.modal} ${styles.roleModal}`} role="dialog" aria-modal="true" aria-labelledby="role-editor-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2 id="role-editor-title">{editingId === "new" ? "新增角色" : "编辑角色"}</h2>
          <button type="button" aria-label="关闭" onClick={() => setEditingId(null)}><X size={18}/></button>
        </div>
        <div className={styles.modalBody}>
          <label>角色名称<input maxLength={30} value={draft.name} disabled={draft.protected} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}/></label>
          <label>角色说明<textarea maxLength={200} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}/></label>
          <label className={styles.checkRow}>
            <input type="checkbox" checked={draft.enabled} disabled={draft.protected} onChange={() => setDraft((current) => ({ ...current, enabled: !current.enabled }))}/>启用该角色
          </label>
          <div className={styles.permissionSection}>
            <span>菜单权限</span>
            <div className={styles.permissionTable}>
              <div><b>菜单</b>{permissionIds.map((permission) => <b key={permission}>{permissionLevels[permission]}</b>)}</div>
              {sectionIds.map((id) => <div key={id}>
                <strong>{permissionMenus[id]}</strong>
                {permissionIds.map((permission) => <label key={permission}>
                  <input type="radio" name={`permission-${id}`} value={permission} aria-label={`${permissionMenus[id]}：${permissionLevels[permission]}`}
                    checked={draft.protected ? permission === "edit" : draft.permissions[id] === permission} disabled={draft.protected} onChange={() => updatePermission(id, permission)}/>
                </label>)}
              </div>)}
            </div>
          </div>
          <label className={styles.checkRow}>
            <input type="checkbox" checked={draft.protected === true || (canGrantDashboardExport && draft.canExportDashboard === true)} disabled={!canGrantDashboardExport}
              onChange={(event) => { const checked = event.target.checked; setDraft((current) => ({ ...current, canExportDashboard: checked })) }}/>
            允许导出数据看板（须至少拥有数据看板的查看权限）
          </label>
          <label className={styles.checkRow}>
            <input type="checkbox" checked={draft.protected === true || (canGrantDoctorsExport && draft.canExportDoctors === true)} disabled={!canGrantDoctorsExport}
              onChange={(event) => { const checked = event.target.checked; setDraft((current) => ({ ...current, canExportDoctors: checked })) }}/>
            允许导出医生用户（须至少拥有医生用户管理的查看权限）
          </label>
          <label className={styles.checkRow}>
            <input type="checkbox" checked={draft.protected === true || (canGrantExport && draft.canExportCompliance === true)} disabled={!canGrantExport}
              onChange={(event) => { const checked = event.target.checked; setDraft((current) => ({ ...current, canExportCompliance: checked })) }}/>
            允许导出合规记录（须拥有合规记录的可编辑权限）
          </label>
        </div>
        <div className={styles.modalFooter}>
          <button type="button" className={styles.secondaryButton} onClick={() => setEditingId(null)}>取消</button>
          <button type="button" className={styles.primaryButton} onClick={save}>保存</button>
        </div>
      </section>
    </div> : null}
  </div>
}
