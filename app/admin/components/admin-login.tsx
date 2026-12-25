"use client"

import { ArrowRight, KeyRound, Mail } from "lucide-react"
import { useEffect, useState } from "react"
import styles from "../admin.module.css"

export function AdminLogin({ onLogin }: { onLogin: (email: string) => string | null }) {
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [countdown, setCountdown] = useState(0)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (countdown === 0) return
    const timer = window.setInterval(() => setCountdown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  const sendCode = () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("请输入正确的邮箱地址")
      return
    }
    setMessage("演示不发送邮件，请填写任意 6 位数字")
    setCountdown(60)
  }

  const submit = () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("请输入正确的邮箱地址")
      return
    }
    if (!/^\d{6}$/.test(code)) {
      setMessage("请输入6位数字验证码")
      return
    }
    setMessage(onLogin(email.trim().toLowerCase()) ?? "")
  }

  return <main className={styles.loginPage}>
    <section className={styles.loginBrand}>
      <div className={styles.loginMark}><span/><span/><span/></div>
      <div>
        <p>CBC-MDS SCREENING CONSOLE</p>
        <h1>让医学规则与内容<br/>保持清晰、一致。</h1>
        <span>评估规则 · 结果内容 · 诊疗路径管理</span>
      </div>
      <small>仅限授权后台人员使用</small>
    </section>
    <section className={styles.loginFormWrap}>
      <div className={styles.loginForm}>
        <div className={styles.loginLogo}><div className={styles.brandMark}><span/><span/><span/></div><strong>CBC-MDS Console</strong></div>
        <h2>登录管理后台</h2>
        <p>使用企业邮箱验证码登录</p>
        <label>邮箱地址<div><Mail size={16}/><input type="email" value={email} onChange={(event)=>{setEmail(event.target.value);setMessage("")}} placeholder="name@company.com"/></div></label>
        <label>验证码<div><KeyRound size={16}/><input inputMode="numeric" maxLength={6} value={code} onChange={(event)=>{setCode(event.target.value.replace(/\D/g,""));setMessage("")}} placeholder="6位验证码"/><button type="button" disabled={countdown>0} onClick={sendCode}>{countdown>0?`${countdown}s后重试`:"获取验证码"}</button></div></label>
        {message ? <div className={styles.loginMessage} role="status">{message}</div> : null}
        <button type="button" className={styles.loginSubmit} onClick={submit}>登录 <ArrowRight size={17}/></button>
        <div className={styles.prototypeHint}>原型演示，不发送真实邮件。<br/>管理员：admin@example.com<br/>仅查看：viewer@example.com<br/>演示验证码：任意 6 位数字</div>
      </div>
    </section>
  </main>
}
