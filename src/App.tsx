import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './App.css'

type TodoList = {
  id: string
  user_id: string
  name: string
  created_at: string
}

type Task = {
  id: string
  list_id: string
  user_id: string
  title: string
  completed: boolean
  created_at: string
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [lists, setLists] = useState<TodoList[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [newTask, setNewTask] = useState('')
  const [newList, setNewList] = useState('')
  const [editingTask, setEditingTask] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [dataLoading, setDataLoading] = useState(false)
  const [error, setError] = useState('')

  const selectedList = lists.find(list => list.id === selectedId)
  const openCount = tasks.filter(task => !task.completed).length
  const completedCount = tasks.filter(task => task.completed).length

  // Restore the existing Supabase session and listen for login/logout.
  useEffect(() => {
    let mounted = true

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
      }
    )

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) setError(error.message)
      setSession(data.session)
      setAuthReady(true)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Load only the signed-in user's lists. RLS enforces ownership.
  useEffect(() => {
    if (!session) {
      setLists([])
      setTasks([])
      setSelectedId(null)
      setDataLoading(false)
      return
    }

    let cancelled = false

    async function loadLists() {
      setDataLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('todo_lists')
        .select('*')
        .order('created_at', { ascending: true })

      if (cancelled) return

      if (error) {
        setError(`Could not load lists: ${error.message}`)
      } else {
        const loadedLists = data ?? []
        setLists(loadedLists)
        setSelectedId(current =>
          current && loadedLists.some(list => list.id === current)
            ? current
            : loadedLists[0]?.id ?? null
        )
      }

      setDataLoading(false)
    }

    loadLists()

    return () => {
      cancelled = true
    }
  }, [session])

  // Load tasks whenever the selected list changes.
  useEffect(() => {
    if (!session || !selectedId) {
      setTasks([])
      return
    }

    let cancelled = false

    async function loadTasks() {
      setError('')

      const { data, error } = await supabase
        .from('todo_tasks')
        .select('*')
        .eq('list_id', selectedId)
        .order('created_at', { ascending: true })

      if (cancelled) return

      if (error) {
        setError(`Could not load tasks: ${error.message}`)
      } else {
        setTasks(data ?? [])
      }
    }

    loadTasks()

    return () => {
      cancelled = true
    }
  }, [session, selectedId])

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthLoading(true)
    setAuthMessage('')
    setError('')

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })

        if (error) throw error

        if (!data.session) {
          setAuthMessage(
            'Account created. Check your email for the confirmation link before signing in.'
          )
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error
      }
    } catch (err) {
      setAuthMessage(
        err instanceof Error ? err.message : 'Authentication failed.'
      )
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setError(error.message)
  }

  async function addList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!newList.trim() || !session?.user) return

    setError('')

    const { data, error } = await supabase
      .from('todo_lists')
      .insert({
        name: newList.trim(),
        user_id: session.user.id,
      })
      .select()
      .single()

    if (error) {
      setError(`Could not create list: ${error.message}`)
      return
    }

    setLists(current => [...current, data])
    setSelectedId(data.id)
    setNewList('')
  }

  async function renameList() {
    if (!selectedList) return

    const name = window.prompt(
      'Enter the new list name:',
      selectedList.name
    )

    if (!name?.trim()) return

    const { data, error } = await supabase
      .from('todo_lists')
      .update({ name: name.trim() })
      .eq('id', selectedList.id)
      .select()
      .single()

    if (error) {
      setError(`Could not rename list: ${error.message}`)
      return
    }

    setLists(current =>
      current.map(list => list.id === data.id ? data : list)
    )
  }

  async function deleteList() {
    if (!selectedList) return

    if (!window.confirm(
      `Delete "${selectedList.name}" and all its tasks?`
    )) return

    setError('')

    // Delete the tasks first, then the list.
    const { error: taskError } = await supabase
      .from('todo_tasks')
      .delete()
      .eq('list_id', selectedList.id)

    if (taskError) {
      setError(`Could not delete list tasks: ${taskError.message}`)
      return
    }

    const { error: listError } = await supabase
      .from('todo_lists')
      .delete()
      .eq('id', selectedList.id)

    if (listError) {
      setError(`Could not delete list: ${listError.message}`)
      return
    }

    const remaining = lists.filter(list => list.id !== selectedList.id)
    setLists(remaining)
    setSelectedId(remaining[0]?.id ?? null)
    setTasks([])
  }

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!newTask.trim() || !selectedId || !session?.user) return

    setError('')

    const { data, error } = await supabase
      .from('todo_tasks')
      .insert({
        title: newTask.trim(),
        list_id: selectedId,
        user_id: session.user.id,
        completed: false,
      })
      .select()
      .single()

    if (error) {
      setError(`Could not add task: ${error.message}`)
      return
    }

    setTasks(current => [...current, data])
    setNewTask('')
  }

  async function toggleTask(task: Task) {
    const { data, error } = await supabase
      .from('todo_tasks')
      .update({ completed: !task.completed })
      .eq('id', task.id)
      .select()
      .single()

    if (error) {
      setError(`Could not update task: ${error.message}`)
      return
    }

    setTasks(current =>
      current.map(item => item.id === data.id ? data : item)
    )
  }

  async function deleteTask(taskId: string) {
    const { error } = await supabase
      .from('todo_tasks')
      .delete()
      .eq('id', taskId)

    if (error) {
      setError(`Could not delete task: ${error.message}`)
      return
    }

    setTasks(current => current.filter(task => task.id !== taskId))
  }

  async function saveTask(taskId: string) {
    if (!editText.trim()) return

    const { data, error } = await supabase
      .from('todo_tasks')
      .update({ title: editText.trim() })
      .eq('id', taskId)
      .select()
      .single()

    if (error) {
      setError(`Could not edit task: ${error.message}`)
      return
    }

    setTasks(current =>
      current.map(task => task.id === data.id ? data : task)
    )

    setEditingTask(null)
    setEditText('')
  }

  if (!authReady) {
    return <main className="app-shell"><p>Checking your session...</p></main>
  }

  // Sign-in and sign-up screen.
  if (!session) {
    return (
      <main style={{
        maxWidth: 420,
        margin: '4rem auto',
        padding: '2rem',
        fontFamily: 'sans-serif',
      }}>
        <h1>✓ TaskFlow</h1>
        <h2>{isSignUp ? 'Create your account' : 'Welcome back'}</h2>
        <p>{isSignUp ? 'Sign up to create your workspace.' : 'Sign in to manage your tasks.'}</p>

        <form onSubmit={handleAuth} style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}>
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            autoComplete="email"
            style={{ padding: '0.8rem' }}
          />

          <input
            type="password"
            placeholder="Password (minimum 6 characters)"
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
            minLength={6}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            style={{ padding: '0.8rem' }}
          />

          <button type="submit" disabled={authLoading} style={{ padding: '0.8rem' }}>
            {authLoading
              ? 'Please wait...'
              : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {authMessage && <p role="status">{authMessage}</p>}
        {error && <p role="alert">{error}</p>}

        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp)
            setAuthMessage('')
            setError('')
          }}
          style={{
            marginTop: '1rem',
            background: 'none',
            border: 'none',
            color: '#2563eb',
            cursor: 'pointer',
          }}
        >
          {isSignUp
            ? 'Already have an account? Sign in'
            : "Don't have an account? Sign up"}
        </button>
      </main>
    )
  }

  // Main TaskFlow workspace.
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">✓</span> TaskFlow
        </div>

        <p className="side-heading">YOUR WORKSPACE</p>

        <div className="list-menu">
          {lists.map(list => (
            <button
              key={list.id}
              className={`list-link ${selectedId === list.id ? 'active' : ''}`}
              onClick={() => setSelectedId(list.id)}
            >
              <span>▤</span>
              <span>{list.name}</span>
              <small>
                {list.id === selectedId
                  ? openCount
                  : ''}
              </small>
            </button>
          ))}
        </div>

        <form className="new-list-form" onSubmit={addList}>
          <input
            value={newList}
            onChange={event => setNewList(event.target.value)}
            placeholder="New list name"
            aria-label="New list name"
            required
          />
          <button type="submit" aria-label="Create list">+</button>
        </form>

        <div className="sidebar-footer">
          Organise your day, one task at a time.
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <span>MY TASKS</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span>{session.user.email}</span>
            <button onClick={handleSignOut}>Sign out</button>
          </div>
        </header>

        {error && (
          <p role="alert" style={{ color: '#dc2626', padding: '0.75rem' }}>
            {error}
          </p>
        )}

        {dataLoading ? (
          <div className="content"><p>Loading your lists...</p></div>
        ) : selectedList ? (
          <div className="content">
            <div className="list-heading">
              <div>
                <p className="eyebrow">YOUR WORKSPACE / TASK LIST</p>
                <h1>{selectedList.name}</h1>
                <p className="subtitle">Keep track of what matters today.</p>
              </div>

              <div className="list-actions">
                <button onClick={renameList} className="secondary-button">
                  Rename
                </button>
                <button onClick={deleteList} className="delete-button">
                  Delete list
                </button>
              </div>
            </div>

            <div className="stats">
              <div className="stat-card">
                <span>Open tasks</span>
                <strong>{openCount}</strong>
              </div>
              <div className="stat-card">
                <span>Completed</span>
                <strong>{completedCount}</strong>
              </div>
              <div className="stat-card">
                <span>Total tasks</span>
                <strong>{tasks.length}</strong>
              </div>
            </div>

            <form className="add-task-form" onSubmit={addTask}>
              <input
                value={newTask}
                onChange={event => setNewTask(event.target.value)}
                placeholder="What needs to get done?"
                aria-label="New task"
                required
              />
              <button type="submit">+ Add task</button>
            </form>

            <div className="task-section">
              <h2>Tasks <span>{tasks.length}</span></h2>

              {tasks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">✓</div>
                  <h3>No tasks yet</h3>
                  <p>Add a task above to get started.</p>
                </div>
              ) : (
                tasks.map(task => (
                  <div
                    className={`task-row ${task.completed ? 'completed' : ''}`}
                    key={task.id}
                  >
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task)}
                      aria-label={`Mark ${task.title} ${task.completed ? 'incomplete' : 'complete'}`}
                    />

                    {editingTask === task.id ? (
                      <form
                        className="edit-form"
                        onSubmit={event => {
                          event.preventDefault()
                          saveTask(task.id)
                        }}
                      >
                        <input
                          value={editText}
                          onChange={event => setEditText(event.target.value)}
                          autoFocus
                          required
                        />
                        <button type="submit">Save</button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(null)
                            setEditText('')
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <span className="task-title">{task.title}</span>
                        <span className="task-status">
                          {task.completed ? 'Completed' : 'Open'}
                        </span>
                        <button
                          className="icon-button"
                          onClick={() => {
                            setEditingTask(task.id)
                            setEditText(task.title)
                          }}
                          aria-label="Edit task"
                        >
                          ✎
                        </button>
                        <button
                          className="icon-button"
                          onClick={() => deleteTask(task.id)}
                          aria-label="Delete task"
                        >
                          ×
                        </button>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="empty-state no-list">
            <h2>No task lists yet</h2>
            <p>Create a list to start organising your tasks.</p>
          </div>
        )}
      </section>
    </main>
  )
}

export default App
