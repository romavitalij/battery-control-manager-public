'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { LOGIN_DOMAIN } from '@/lib/dealer-config'

export default function Auth() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')

    try {
      // Перетворюємо введений логін у технічний email, який чекає Supabase
      const cleanUsername = username.trim().toLowerCase()
      const technicalEmail = `${cleanUsername}@${LOGIN_DOMAIN}`

      const { error } = await supabase.auth.signInWithPassword({
        email: technicalEmail,
        password,
      })

      if (error) throw error
    } catch (error) {
      console.error(error)
      setErrorMsg('Невірний логін або пароль. Перевірте дані.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-2xl w-full max-w-md p-8 shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-yellow-500">Battery Control Manager</h1>
          <p className="text-slate-400 text-xs mt-2">Будь ласка, увійдіть у систему для доступу до складу</p>
        </div>

        {errorMsg && (
          <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs mb-6 text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Логін</label>
            <input 
              type="text" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              className="w-full bg-slate-900 border border-slate-850 rounded-lg px-3.5 py-2.5 text-white text-sm focus:border-yellow-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Пароль</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="password"
              className="w-full bg-slate-900 border border-slate-850 rounded-lg px-3.5 py-2.5 text-white text-sm focus:border-yellow-500 focus:outline-none"
              required
            />
          </div>

    <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-3 rounded-lg text-sm transition disabled:opacity-50 mt-2 shadow-lg shadow-yellow-500/10"
          >
            {loading ? 'Вхід у систему...' : 'Увійти'}
          </button>
        </form>
      </div>
    </div>
  )
}