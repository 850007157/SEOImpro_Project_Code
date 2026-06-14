import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { authAPI } from '../services/api'
import './ProfilePage.css'

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [pwd, setPwd] = useState({ current: '', new: '', confirm: '' })
  const [profileMsg, setProfileMsg] = useState('')
  const [pwdMsg, setPwdMsg] = useState('')
  const [profileErr, setProfileErr] = useState('')
  const [pwdErr, setPwdErr] = useState('')

  const saveProfile = async (e) => {
    e.preventDefault()
    setProfileMsg(''); setProfileErr('')
    try {
      await authAPI.updateProfile({ name })
      setProfileMsg('Profile updated successfully!')
    } catch (err) {
      setProfileErr(err.response?.data?.error || 'Update failed')
    }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    setPwdMsg(''); setPwdErr('')
    if (pwd.new !== pwd.confirm) { setPwdErr('Passwords do not match'); return }
    try {
      await authAPI.updatePassword({ currentPassword: pwd.current, newPassword: pwd.new })
      setPwdMsg('Password updated successfully!')
      setPwd({ current: '', new: '', confirm: '' })
    } catch (err) {
      setPwdErr(err.response?.data?.error || 'Update failed')
    }
  }

  return (
    <div className="profile-page">
      <div className="container z1">
        <h1 className="profile-title">Account Settings</h1>

        <div className="profile-grid">
          {/* Profile */}
          <div className="card">
            <h2 className="card-section-title">Profile Information</h2>
            <div className="profile-avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div className="profile-plan-badge">{user?.plan} plan</div>

            {profileMsg && <div className="msg-success">{profileMsg}</div>}
            {profileErr && <div className="msg-error">{profileErr}</div>}

            <form onSubmit={saveProfile}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input type="email" value={user?.email} disabled style={{opacity:0.5}} />
                <p className="form-help">Email cannot be changed</p>
              </div>
              <button type="submit" className="btn btn-primary">Save Changes</button>
            </form>
          </div>

          {/* Password */}
          <div className="card">
            <h2 className="card-section-title">Change Password</h2>

            {pwdMsg && <div className="msg-success">{pwdMsg}</div>}
            {pwdErr && <div className="msg-error">{pwdErr}</div>}

            <form onSubmit={savePassword}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input type="password" value={pwd.current} onChange={e => setPwd(p => ({...p, current: e.target.value}))} required />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" value={pwd.new} onChange={e => setPwd(p => ({...p, new: e.target.value}))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input type="password" value={pwd.confirm} onChange={e => setPwd(p => ({...p, confirm: e.target.value}))} required />
              </div>
              <button type="submit" className="btn btn-primary">Update Password</button>
            </form>

            <hr style={{border:'none', borderTop:'1px solid var(--border)', margin:'28px 0'}} />
            <h3 style={{marginBottom:12, fontSize:15}}>Danger Zone</h3>
            <button className="btn btn-danger" onClick={logout}>Sign Out of Account</button>
          </div>
        </div>
      </div>
    </div>
  )
}
