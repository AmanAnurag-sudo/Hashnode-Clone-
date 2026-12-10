import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import ProfilePage from './ProfilePage.jsx'
import './App.css'

const avatarColors = ['avatar-lilac', 'avatar-sky', 'avatar-peach', 'avatar-mint']
const publicPostPageSize = 10

function isUnmodifiedPrimaryClick(event) {
  return event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
}

function getPublicPostsUrl(page, search, tagSlug, sort) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(publicPostPageSize),
    sort,
  })
  if (search) params.set('search', search)

  const endpoint = tagSlug
    ? `/api/tags/${encodeURIComponent(tagSlug)}/posts`
    : '/api/posts'
  return `${endpoint}?${params.toString()}`
}

function appendUniquePosts(existingPosts, incomingPosts) {
  const postIds = new Set(existingPosts.map((post) => post.id))
  const uniqueIncomingPosts = incomingPosts.filter((post) => {
    if (postIds.has(post.id)) return false
    postIds.add(post.id)
    return true
  })
  return [...existingPosts, ...uniqueIncomingPosts]
}

function isPublishedApiPost(post) {
  return Boolean(post && (
    (post.status === 'published' && post.isPublished !== false) ||
    (post.status === undefined && post.isPublished === true)
  ))
}

function mapApiPost(post) {
  const author = post.author && typeof post.author === 'object' ? post.author : {}
  const authorName = typeof author.name === 'string' && author.name.trim()
    ? author.name.trim()
    : 'Community author'
  const initials = authorName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  const content = typeof post.content === 'string' ? post.content : ''
  const description = content
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const tags = Array.isArray(post.tags)
    ? post.tags.filter((tag) => typeof tag === 'string')
    : []
  const createdAt = new Date(post.createdAt)
  const date = Number.isNaN(createdAt.getTime())
    ? 'Recently'
    : createdAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const authorColorIndex = Array.from(String(post._id || post.slug || ''))
    .reduce((sum, character) => sum + character.charCodeAt(0), 0) % avatarColors.length
  const firstTag = tags[0] || ''
  const artClass = {
    react: 'art-react',
    nodejs: 'art-node',
    javascript: 'art-javascript',
    api: 'art-api',
  }[firstTag.toLowerCase()] || ''

  return {
    id: post._id || post.slug,
    avatarColor: avatarColors[authorColorIndex],
    avatarImage: typeof author.profileImage === 'string' ? author.profileImage : '',
    initials: initials || 'CA',
    author: authorName,
    username: typeof author.username === 'string' && author.username.trim()
      ? author.username.trim()
      : '',
    date,
    slug: post.slug || post._id,
    title: typeof post.title === 'string' && post.title.trim()
      ? post.title
      : 'Untitled story',
    description: description.length > 180
      ? `${description.slice(0, 177)}...`
      : description || 'No preview is available for this story.',
    tags,
    readTime: Math.max(1, Math.ceil(content.trim().split(/\s+/).filter(Boolean).length / 200)),
    likes: Number.isFinite(post.likes) ? post.likes : 0,
    coverImage: typeof post.coverImage === 'string' ? post.coverImage : '',
    artClass,
    artLabel: firstTag ? firstTag.toUpperCase() : 'STORY',
    artSymbol: firstTag.slice(0, 2).toUpperCase() || '✦',
    artCaption: 'A story from the developer community',
    following: Boolean(post.following),
  }
}

function getProfileUsernameFromPath() {
  const match = window.location.pathname.match(/^\/users\/([^/]+)\/?$/)
  if (!match) return ''

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

const iconPaths = {
  bookmark: <path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z" />,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>,
  heart: <path d="M20.8 8.8c0 4.4-8.8 10-8.8 10S3.2 13.2 3.2 8.8a4.3 4.3 0 0 1 8.8-1 4.3 4.3 0 0 1 8.8 1Z" />,
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
  tag: <><path d="m20.6 13.4-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1" /></>,
  users: <><path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" /><circle cx="10" cy="8" r="3.5" /><path d="M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M16 4.65a3.5 3.5 0 0 1 0 6.7" /></>,
  write: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
}

function Icon({ name, size = 18, ...props }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {iconPaths[name]}
    </svg>
  )
}

const navigation = [
  { label: 'Home', icon: 'home' },
  { label: 'Explore', icon: 'compass' },
  { label: 'Tags', icon: 'tag' },
  { label: 'Following', icon: 'users' },
  { label: 'Bookmarks', icon: 'bookmark' },
]

function Logo() {
  return (
    <a className="brand" href="/" aria-label="Hashnode home">
      <span className="brand-mark">h</span>
      <span>Hashnode</span>
    </a>
  )
}

function ThemeToggle({ theme, onToggle }) {
  const nextTheme = theme === 'light' ? 'dark' : 'light'

  return (
    <button
      className="theme-toggle"
      type="button"
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      onClick={onToggle}
    >
      <span aria-hidden="true">{theme === 'light' ? '☾' : '☀'}</span>
      <span className="theme-toggle-label">{theme === 'light' ? 'Dark' : 'Light'} mode</span>
    </button>
  )
}

function NotificationBell({ isAuthenticated, onNavigate, onNavigateProfile }) {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [markingId, setMarkingId] = useState('')
  const [refreshRevision, setRefreshRevision] = useState(0)

  useEffect(() => {
    if (!isAuthenticated) return undefined

    const controller = new AbortController()
    const loadNotifications = async () => {
      setIsLoading(true)
      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) throw new Error('Sign in again to view notifications.')

        const response = await fetch('/api/notifications', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        const result = await response.json().catch(() => null)
        if (!response.ok || !result?.success || !Array.isArray(result.notifications)) {
          throw new Error(result?.message || `Could not load notifications (HTTP ${response.status}).`)
        }

        setNotifications(result.notifications)
        setUnreadCount(Number.isInteger(result.unreadCount) ? result.unreadCount : 0)
        setError('')
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setError(loadError instanceof Error ? loadError.message : 'Could not load notifications.')
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadNotifications()
    const intervalId = window.setInterval(loadNotifications, 30000)
    return () => {
      controller.abort()
      window.clearInterval(intervalId)
    }
  }, [isAuthenticated, refreshRevision])

  const markAsRead = async (notification) => {
    if (notification.readAt || markingId) return
    const notificationId = String(notification._id)
    setMarkingId(notificationId)
    setError('')
    try {
      const token = window.localStorage.getItem('hashnode-token')
      if (!token) throw new Error('Sign in again to update notifications.')
      const response = await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.success || !result.notification) {
        throw new Error(result?.message || `Could not update notification (HTTP ${response.status}).`)
      }

      setNotifications((current) => current.map((item) =>
        String(item._id) === notificationId ? { ...item, readAt: result.notification.readAt } : item
      ))
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : 'Could not update notification.')
    } finally {
      setMarkingId('')
    }
  }

  const getNotificationTarget = (notification) => {
    if (notification.type === 'new_follower' && notification.actor?.username) {
      return `/users/${encodeURIComponent(notification.actor.username)}`
    }
    if (notification.post?.slug) return `/posts/${encodeURIComponent(notification.post.slug)}`
    return ''
  }

  const openNotification = (event, notification) => {
    const target = getNotificationTarget(notification)
    if (!target) return
    if (!isUnmodifiedPrimaryClick(event)) return
    event.preventDefault()
    setIsOpen(false)
    if (notification.type === 'new_follower' && notification.actor?.username) {
      onNavigateProfile(notification.actor.username)
    } else {
      onNavigate(target)
    }
  }

  if (!isAuthenticated) return null

  return (
    <div className="notification-control">
      <button
        className="notification-button"
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        aria-controls="notification-dropdown"
        onClick={() => {
          const shouldOpen = !isOpen
          setIsOpen(shouldOpen)
          if (shouldOpen) setRefreshRevision((revision) => revision + 1)
        }}
      >
        <Icon name="bell" size={19} />
        {unreadCount > 0 && (
          <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        )}
      </button>
      {isOpen && (
        <section className="notification-dropdown" id="notification-dropdown" aria-label="Notifications">
          <div className="notification-heading">
            <h2>Notifications</h2>
            {unreadCount > 0 && <span>{unreadCount} unread</span>}
          </div>
          {error && <p className="notification-error" role="alert">{error}</p>}
          {isLoading && notifications.length === 0 ? (
            <p className="notification-empty" role="status">Loading notifications…</p>
          ) : notifications.length === 0 ? (
            <p className="notification-empty">You’re all caught up.</p>
          ) : (
            <div className="notification-list">
              {notifications.map((notification) => {
                const target = getNotificationTarget(notification)
                const isUnread = !notification.readAt
                const actorName = notification.actor?.name || notification.actor?.username || 'Someone'
                return (
                  <article
                    className={`notification-item${isUnread ? ' is-unread' : ''}`}
                    key={notification._id}
                  >
                    {target ? (
                      <a href={target} onClick={(event) => openNotification(event, notification)}>
                        <strong>{actorName}</strong>
                        {notification.type === 'new_follower'
                          ? ' started following you.'
                          : ` commented on “${notification.post?.title || 'your post'}”.`}
                      </a>
                    ) : (
                      <p>
                        <strong>{actorName}</strong>
                        {notification.type === 'new_follower'
                          ? ' started following you.'
                          : ' commented on your post.'}
                      </p>
                    )}
                    <div className="notification-item-footer">
                      <time dateTime={notification.createdAt || undefined}>
                        {notification.createdAt && !Number.isNaN(new Date(notification.createdAt).getTime())
                          ? new Date(notification.createdAt).toLocaleString()
                          : 'Recently'}
                      </time>
                      {isUnread && (
                        <button
                          type="button"
                          disabled={markingId === String(notification._id)}
                          onClick={() => markAsRead(notification)}
                        >
                          {markingId === String(notification._id) ? 'Marking…' : 'Mark read'}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function Header({ search, setSearch, theme, onToggleTheme, isAuthenticated, currentUser, onLogout, onNavigateProfile, onNavigate, pathname }) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Logo />
        <nav className="top-links" aria-label="Main navigation">
          <a className={`top-link ${pathname === '/' ? 'active' : ''}`} href="/" onClick={(event) => {
            if (!isUnmodifiedPrimaryClick(event)) return
            event.preventDefault()
            onNavigate('/')
          }}>Home</a>
          <a className={`top-link ${pathname === '/explore' ? 'active' : ''}`} href="/explore" onClick={(event) => {
            if (!isUnmodifiedPrimaryClick(event)) return
            event.preventDefault()
            onNavigate('/explore')
          }}>Explore</a>
        </nav>
        <label className={`search-box ${mobileSearchOpen ? 'search-open' : ''}`}>
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Search stories and developers"
            placeholder="Search stories, tags, people..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>
        <div className="header-actions">
          <NotificationBell
            key={currentUser?._id || (isAuthenticated ? 'authenticated' : 'signed-out')}
            isAuthenticated={isAuthenticated}
            onNavigate={onNavigate}
            onNavigateProfile={onNavigateProfile}
          />
          <button
            className="icon-button mobile-search-toggle"
            type="button"
            aria-label="Toggle search"
            onClick={() => setMobileSearchOpen((open) => !open)}
          >
            <Icon name="search" />
          </button>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <a
            className="write-button"
            href={isAuthenticated ? '/write' : '/login?next=%2Fwrite'}
            onClick={(event) => {
              if (!isUnmodifiedPrimaryClick(event)) return
              event.preventDefault()
              onNavigate(isAuthenticated ? '/write' : '/login?next=%2Fwrite')
            }}
          >
            <Icon name="write" size={16} />
            <span>Write</span>
          </a>
          {isAuthenticated ? (
            <>
              {currentUser?.username && (
                <a
                  className="sign-in-button header-profile-link"
                  href={`/users/${encodeURIComponent(currentUser.username)}`}
                  onClick={(event) => {
                    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    onNavigateProfile(currentUser.username)
                  }}
                >
                  Profile
                </a>
              )}
              <button className="sign-in-button" type="button" onClick={onLogout}>Log out</button>
            </>
          ) : (
            <a className="sign-in-button" href="/login">Sign in</a>
          )}
        </div>
      </div>
    </header>
  )
}

function AuthPage({ page, theme, onToggleTheme, onLoginSuccess }) {
  const isRegister = page === 'register'
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setNotice(null)

    const formData = new FormData(event.currentTarget)
    const payload = {
      ...(isRegister && {
        name: formData.get('name'),
        username: formData.get('username'),
      }),
      email: formData.get('email'),
      password: formData.get('password'),
    }

    try {
      const response = await fetch(`/api/users/${isRegister ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()

      if (!response.ok || !result || typeof result !== 'object' || !result.success) {
        throw new Error(
          typeof result?.message === 'string' && result.message
            ? result.message
            : `Authentication request failed (HTTP ${response.status}).`,
        )
      }

      if (isRegister) {
        setNotice({
          type: 'success',
          message: typeof result.message === 'string' && result.message
            ? result.message
            : 'Account created successfully. You can now sign in.',
        })
        return
      }

      if (typeof result.token !== 'string' || !result.token) {
        throw new Error('The login response did not include an authentication token.')
      }

      window.localStorage.setItem('hashnode-token', result.token)
      onLoginSuccess()
    } catch (error) {
      setNotice({
        type: 'error',
        message: error instanceof Error ? error.message : 'Authentication failed. Please try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <Logo />
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <div className="auth-brand-mark" aria-hidden="true">h</div>
          <p className="auth-eyebrow">{isRegister ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</p>
          <h1 id="auth-title">{isRegister ? 'Create your account' : 'Sign in to Hashnode'}</h1>
          <p className="auth-intro">
            {isRegister
              ? 'Share ideas and connect with developers around the world.'
              : 'Continue to your developer community.'}
          </p>
          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label>
                Name
                <input
                  type="text"
                  name="name"
                  placeholder="Your name"
                  autoComplete="name"
                  minLength={2}
                  required
                />
              </label>
            )}
            {isRegister && (
              <label>
                Username
                <input
                  type="text"
                  name="username"
                  placeholder="Choose a username"
                  autoComplete="username"
                  required
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>
            <label>
              Password
              <div className="auth-password-field">
                <input
                  className="auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="At least 8 characters"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={isRegister ? 8 : undefined}
                  required
                />
                {!isRegister && (
                  <button
                    className="auth-password-toggle"
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                )}
              </div>
            </label>
            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isRegister ? 'Create account' : 'Sign in'}
            </button>
            {notice && (
              <p className="auth-notice" role={notice.type === 'error' ? 'alert' : 'status'}>
                {notice.message}
              </p>
            )}
          </form>
          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to Hashnode?'}
            {' '}
            <a href={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </a>
          </p>
        </section>
      </main>
      <p className="auth-footer">© 2025 Hashnode · Built for developers</p>
    </div>
  )
}

function Sidebar({ activeItem, onNavigate, onWrite }) {
  return (
    <aside className="left-sidebar" aria-label="Your navigation">
      <p className="sidebar-label">MENU</p>
      <nav className="side-nav">
        {navigation.map((item) => (
          <button
            className={`side-nav-item ${activeItem === item.label ? 'selected' : ''}`}
            key={item.label}
            type="button"
            onClick={() => onNavigate(item.label)}
          >
            <Icon name={item.icon} size={19} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <div className="sidebar-note-icon"><Icon name="write" size={17} /></div>
        <strong>Your ideas deserve an audience.</strong>
        <p>Share what you know with the developer community.</p>
        <a href="/write" onClick={(event) => {
          if (!isUnmodifiedPrimaryClick(event)) return
          event.preventDefault()
          onWrite()
        }}>Start writing <span aria-hidden="true">→</span></a>
      </div>
      <p className="sidebar-footer">© 2025 Hashnode&nbsp; · &nbsp;About&nbsp; · &nbsp;Help</p>
    </aside>
  )
}

function PostCard({ post, tagOptions, isLiked, isBookmarked, isPending, onLike, onBookmark, onOpenPost, onNavigateProfile, onTagClick }) {
  const [avatarImageFailed, setAvatarImageFailed] = useState(false)
  const [coverImageFailed, setCoverImageFailed] = useState(false)
  const showAvatarImage = post.avatarImage && !avatarImageFailed
  const showCoverImage = post.coverImage && !coverImageFailed

  return (
    <article className="post-card">
      <div className="post-main">
        <div className="post-author">
          <a
            className="post-author-profile-link"
            href={post.username ? `/users/${encodeURIComponent(post.username)}` : undefined}
            aria-label={post.username ? `View ${post.author}'s profile` : undefined}
            onClick={(event) => {
              if (!post.username) return
              if (!isUnmodifiedPrimaryClick(event)) return
              event.preventDefault()
              onNavigateProfile(post.username)
            }}
          >
            <div className={`avatar ${post.avatarColor}`} aria-hidden="true">
              {showAvatarImage ? (
                <img
                  className="post-avatar-image"
                  src={post.avatarImage}
                  alt=""
                  onError={() => setAvatarImageFailed(true)}
                />
              ) : post.initials}
            </div>
          </a>
          <div className="author-details">
            <a
              href={post.username ? `/users/${encodeURIComponent(post.username)}` : undefined}
              onClick={(event) => {
                if (!post.username) return
                if (!isUnmodifiedPrimaryClick(event)) return
                event.preventDefault()
                onNavigateProfile(post.username)
              }}
            >
              <strong>{post.author}</strong>
            </a>
            <span>@{post.username || 'community'} <i>·</i> {post.date}</span>
          </div>
        </div>
        <a
          className="post-title"
          href={`/posts/${encodeURIComponent(post.slug)}`}
          onClick={(event) => {
            if (!isUnmodifiedPrimaryClick(event)) return
            event.preventDefault()
            onOpenPost(post.slug)
          }}
        >
          {post.title}
        </a>
        <p className="post-description">{post.description}</p>
        <div className="post-tags">
          {post.tags.map((tag) => {
            const tagSlug = tagOptions.find((option) =>
              option.name.toLowerCase() === tag.toLowerCase()
            )?.slug || tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

            return (
              <a href={`/explore?tag=${encodeURIComponent(tagSlug)}`} key={tag} onClick={(event) => {
                if (!isUnmodifiedPrimaryClick(event)) return
                event.preventDefault()
                onTagClick(tagSlug)
              }}>#{tag}</a>
            )
          })}
        </div>
        <div className="post-footer">
          <span className="read-time"><Icon name="clock" size={15} /> {post.readTime} min read</span>
          <div className="post-actions">
            <button
              className={`post-action ${isLiked ? 'is-active' : ''}`}
              type="button"
              aria-label={`${isLiked ? 'Unlike' : 'Like'} ${post.title}`}
              aria-pressed={isLiked}
              disabled={isPending}
              onClick={() => onLike(post.id, isLiked)}
            >
              <Icon name="heart" size={17} />
              <span>{post.likes}</span>
            </button>
            <button
              className={`post-action bookmark-action ${isBookmarked ? 'is-active' : ''}`}
              type="button"
              aria-label={`${isBookmarked ? 'Remove bookmark for' : 'Bookmark'} ${post.title}`}
              aria-pressed={isBookmarked}
              disabled={isPending}
              onClick={() => onBookmark(post.id, isBookmarked)}
            >
              <Icon name="bookmark" size={17} />
            </button>
          </div>
        </div>
      </div>
      <div className={`post-art ${post.artClass}`} aria-hidden="true">
        {showCoverImage ? (
          <img
            className="post-cover-image"
            src={post.coverImage}
            alt=""
            onError={() => setCoverImageFailed(true)}
          />
        ) : (
          <>
            <span className="art-label">{post.artLabel}</span>
            <span className="art-decoration">{post.artSymbol}</span>
            <span className="art-caption">{post.artCaption}</span>
          </>
        )}
      </div>
    </article>
  )
}

function getPostSlugFromPath() {
  const match = window.location.pathname.match(/^\/posts\/([^/]+)\/?$/)

  if (!match) return ''

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function getWritePostIdFromPath() {
  const match = window.location.pathname.match(/^\/write\/([^/]+)\/?$/)
  if (!match || match[1] === 'new') return ''

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function PostDetail({ slug, onBack, onNavigateProfile, isAuthenticated, currentUser }) {
  const [post, setPost] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    const loadPost = async () => {
      setStatus('loading')
      setError('')
      setPost(null)

      try {
        const response = await fetch(`/api/posts/${encodeURIComponent(slug)}`, {
          signal: controller.signal,
        })

        if (response.status === 404) {
          setStatus('not-found')
          return
        }

        if (!response.ok) {
          throw new Error(`Could not load this story (HTTP ${response.status}).`)
        }

        const result = await response.json()

        if (!result.success || !result.post || typeof result.post !== 'object') {
          throw new Error('The server returned an invalid story response.')
        }

        setPost(result.post)
        setStatus('success')
      } catch (loadError) {
        if (loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load this story.')
        setStatus('error')
      }
    }

    loadPost()
    return () => controller.abort()
  }, [retryCount, slug])

  if (status === 'loading') {
    return (
      <div className="empty-state post-detail-status" role="status">
        <span className="feed-spinner" aria-hidden="true" />
        <h2>Loading story</h2>
        <p>Fetching this post.</p>
      </div>
    )
  }

  if (status === 'not-found') {
    return (
      <div className="empty-state post-detail-status" role="status">
        <div className="empty-state-icon"><Icon name="search" size={22} /></div>
        <h2>Story not found</h2>
        <p>This post may have been removed or is no longer available.</p>
        <button type="button" onClick={onBack}>Back to feed</button>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="empty-state post-detail-status" role="alert">
        <div className="empty-state-icon"><Icon name="search" size={22} /></div>
        <h2>Story couldn’t be loaded</h2>
        <p>{error}</p>
        <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
          Try again
        </button>
        <button className="post-detail-back-button" type="button" onClick={onBack}>
          Back to feed
        </button>
      </div>
    )
  }

  const author = post.author && typeof post.author === 'object' ? post.author : {}
  const authorName = typeof author.name === 'string' && author.name.trim()
    ? author.name.trim()
    : 'Community author'
  const initials = authorName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'CA'
  const createdAt = new Date(post.createdAt)
  const date = post.createdAt && !Number.isNaN(createdAt.getTime())
    ? createdAt.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    : 'Date unavailable'
  const title = typeof post.title === 'string' && post.title.trim()
    ? post.title.trim()
    : 'Untitled story'
  const content = typeof post.content === 'string' && post.content.trim()
    ? post.content
    : 'No content is available for this post.'
  const tags = Array.isArray(post.tags)
    ? post.tags.filter((tag) => typeof tag === 'string' && tag.trim())
    : []

  return (
    <article className="post-detail">
      <button className="post-detail-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to feed
      </button>
      <header className="post-detail-header">
        <h1>{title}</h1>
        <div className="post-detail-byline">
          <a
            className="post-author-profile-link"
            href={author.username ? `/users/${encodeURIComponent(author.username)}` : undefined}
            aria-label={author.username ? `View ${authorName}'s profile` : undefined}
            onClick={(event) => {
              if (!author.username) return
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigateProfile(author.username)
            }}
          >
            <div className="avatar avatar-sky" aria-hidden="true">
              {typeof author.profileImage === 'string' && author.profileImage ? (
                <img className="post-avatar-image" src={author.profileImage} alt="" />
              ) : initials}
            </div>
          </a>
          <div>
            {author.username ? (
              <a
                href={`/users/${encodeURIComponent(author.username)}`}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigateProfile(author.username)
                }}
              >
                <strong>{authorName}</strong>
              </a>
            ) : <strong>{authorName}</strong>}
            <span>{date}</span>
          </div>
        </div>
        {tags.length > 0 ? (
          <div className="post-detail-tags" aria-label="Post tags">
            {tags.map((tag, index) => <span key={`${tag}-${index}`}>#{tag}</span>)}
          </div>
        ) : (
          <p className="post-detail-no-tags">No tags</p>
        )}
      </header>
      <div className="post-detail-content markdown-content">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
      <CommentsSection
        postId={post._id}
        slug={post.slug || slug}
        isAuthenticated={isAuthenticated}
        currentUserId={currentUser?._id}
      />
    </article>
  )
}

async function getCommentResponse(response, fallbackMessage) {
  let result

  try {
    result = await response.json()
  } catch {
    throw new Error(fallbackMessage)
  }

  if (!response.ok || !result || result.success !== true) {
    throw new Error(
      typeof result?.message === 'string' && result.message
        ? result.message
        : `${fallbackMessage} (HTTP ${response.status}).`,
    )
  }

  return result
}

function CommentItem({
  comment,
  currentUserId,
  deletingCommentId,
  isAuthenticated,
  onReply,
  onDelete,
}) {
  const [isReplying, setIsReplying] = useState(false)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [avatarImageFailed, setAvatarImageFailed] = useState(false)
  const author = comment.author && typeof comment.author === 'object'
    ? comment.author
    : null
  const authorName = author?.name || 'Community member'
  const initials = authorName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'CM'
  const profileImage = typeof author?.profileImage === 'string'
    ? author.profileImage
    : ''
  const createdAt = new Date(comment.createdAt)
  const date = Number.isNaN(createdAt.getTime())
    ? 'Date unavailable'
    : createdAt.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })

  const handleReply = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setError('')

    try {
      await onReply(comment._id, replyContent)
      setReplyContent('')
      setIsReplying(false)
    } catch (replyError) {
      setError(replyError instanceof Error ? replyError.message : 'Could not post your reply.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <article className="comment-item">
      <div className="comment-content">
        <div className="comment-meta">
          <div className="avatar avatar-sky comment-avatar" aria-hidden="true">
            {profileImage && !avatarImageFailed ? (
              <img
                className="post-avatar-image"
                src={profileImage}
                alt=""
                onError={() => setAvatarImageFailed(true)}
              />
            ) : initials}
          </div>
          <strong>{authorName}</strong>
          <time dateTime={comment.createdAt || undefined}>{date}</time>
        </div>
        <p>{comment.content}</p>
        <div className="comment-actions">
          {isAuthenticated && (
            <button type="button" onClick={() => {
              setIsReplying((replying) => !replying)
              setError('')
            }}>
              {isReplying ? 'Cancel reply' : 'Reply'}
            </button>
          )}
          {currentUserId && String(author?._id) === String(currentUserId) && (
            <button
              type="button"
              className="comment-delete-button"
              disabled={deletingCommentId === String(comment._id)}
              onClick={() => onDelete(comment)}
            >
              {deletingCommentId === String(comment._id) ? 'Deleting…' : 'Delete'}
            </button>
          )}
        </div>
        {isReplying && (
          <form className="comment-reply-form" onSubmit={handleReply}>
            <label>
              Write a reply
              <textarea
                value={replyContent}
                onChange={(event) => setReplyContent(event.target.value)}
                rows={3}
                required
              />
            </label>
            {error && <p className="comment-error" role="alert">{error}</p>}
            <button type="submit" disabled={isSubmitting || !replyContent.trim()}>
              {isSubmitting ? 'Replying…' : 'Post reply'}
            </button>
          </form>
        )}
      </div>
      {comment.replies.length > 0 && (
        <div className="comment-replies">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply._id}
              comment={reply}
              currentUserId={currentUserId}
              deletingCommentId={deletingCommentId}
              isAuthenticated={isAuthenticated}
              onReply={onReply}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </article>
  )
}

function CommentsSection({ postId, slug, isAuthenticated, currentUserId }) {
  const [comments, setComments] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [commentContent, setCommentContent] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingCommentId, setDeletingCommentId] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    const loadComments = async () => {
      setStatus('loading')
      setError('')

      try {
        const response = await fetch(
          `/api/posts/${encodeURIComponent(postId)}/comments`,
          { signal: controller.signal },
        )
        const result = await getCommentResponse(response, 'Could not load comments.')

        if (!Array.isArray(result.comments)) {
          throw new Error('The server returned an invalid comments response.')
        }

        setComments(result.comments)
        setStatus('success')
      } catch (loadError) {
        if (loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load comments.')
        setStatus('error')
      }
    }

    loadComments()
    return () => controller.abort()
  }, [postId, revision])

  const commentTree = useMemo(() => {
    const commentsById = new Map(
      comments.map((comment) => [String(comment._id), { ...comment, replies: [] }]),
    )
    const roots = []

    comments.forEach((comment) => {
      const currentComment = commentsById.get(String(comment._id))
      const parentId = comment.parentComment && typeof comment.parentComment === 'object'
        ? comment.parentComment._id
        : comment.parentComment
      const parent = parentId ? commentsById.get(String(parentId)) : null

      if (parent) {
        parent.replies.push(currentComment)
      } else {
        roots.push(currentComment)
      }
    })

    return roots
  }, [comments])

  const submitComment = async (content, parentCommentId) => {
    const token = window.localStorage.getItem('hashnode-token')
    if (!token) throw new Error('Sign in again to join the discussion.')

    const endpoint = parentCommentId
      ? `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(parentCommentId)}/replies`
      : `/api/posts/${encodeURIComponent(postId)}/comments`
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content: content.trim() }),
    })
    const result = await getCommentResponse(response, 'Could not post your comment.')

    if (!result.comment || typeof result.comment !== 'object') {
      throw new Error('The server returned an invalid comment response.')
    }

    setRevision((value) => value + 1)
  }

  const handleCommentSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError('')

    try {
      await submitComment(commentContent, null)
      setCommentContent('')
    } catch (submitError) {
      setActionError(submitError instanceof Error ? submitError.message : 'Could not post your comment.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const deleteComment = async (comment) => {
    if (!window.confirm('Delete this comment? Its replies will remain in the discussion.')) return

    setActionError('')
    setDeletingCommentId(String(comment._id))
    try {
      const token = window.localStorage.getItem('hashnode-token')
      if (!token) throw new Error('Sign in again to delete this comment.')

      const response = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(comment._id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      )
      await getCommentResponse(response, 'Could not delete this comment.')
      setRevision((value) => value + 1)
    } catch (deleteError) {
      setActionError(deleteError instanceof Error ? deleteError.message : 'Could not delete this comment.')
    } finally {
      setDeletingCommentId('')
    }
  }

  return (
    <section className="comments-section" aria-labelledby="comments-title">
      <h2 id="comments-title">Comments</h2>
      {isAuthenticated ? (
        <form className="comment-form" onSubmit={handleCommentSubmit}>
          <label>
            Add a comment
            <textarea
              value={commentContent}
              onChange={(event) => setCommentContent(event.target.value)}
              rows={4}
              required
            />
          </label>
          <button type="submit" disabled={isSubmitting || !commentContent.trim()}>
            {isSubmitting ? 'Posting…' : 'Post comment'}
          </button>
        </form>
      ) : (
        <p className="comment-sign-in">
          <a href={`/login?next=${encodeURIComponent(`/posts/${slug}`)}`}>
            Sign in
          </a>{' '}
          to join the discussion.
        </p>
      )}
      {actionError && <p className="comment-error" role="alert">{actionError}</p>}
      {status === 'loading' ? (
        <div className="comment-status" role="status">
          <span className="feed-spinner" aria-hidden="true" />
          <p>Loading comments…</p>
        </div>
      ) : status === 'error' ? (
        <div className="comment-status" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setRevision((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : commentTree.length === 0 ? (
        <p className="comment-empty">No comments yet. Start the conversation.</p>
      ) : (
        <div className="comment-list">
          {commentTree.map((comment) => (
            <CommentItem
              key={comment._id}
              comment={comment}
              currentUserId={currentUserId}
              deletingCommentId={deletingCommentId}
              isAuthenticated={isAuthenticated}
              onReply={submitComment}
              onDelete={deleteComment}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function WritePage({ postId, isEditor, onNavigate }) {
  const [posts, setPosts] = useState([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const [coverImage, setCoverImage] = useState('')
  const [tags, setTags] = useState('')
  const [pageStatus, setPageStatus] = useState('loading')
  const [saveStatus, setSaveStatus] = useState('')
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const loadPosts = async () => {
      setPageStatus('loading')
      setError('')
      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) throw new Error('Sign in again to manage your stories.')

        const response = await fetch('/api/posts/mine', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) throw new Error(`Could not load your stories (HTTP ${response.status}).`)
        const result = await response.json()
        if (!result?.success || !Array.isArray(result.posts)) {
          throw new Error(result?.message || 'The server returned an invalid stories response.')
        }

        setPosts(result.posts)
        if (postId) {
          const post = result.posts.find((item) => item._id === postId)
          if (!post) throw new Error('This story could not be found in your account.')
          setTitle(post.title || '')
          setContent(post.content || '')
          setCoverImage(post.coverImage || '')
          setTags(Array.isArray(post.tags) ? post.tags.join(', ') : '')
        }
        setPageStatus('success')
      } catch (loadError) {
        if (loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load your stories.')
        setPageStatus('error')
      }
    }

    loadPosts()
    return () => controller.abort()
  }, [postId, retryCount])

  const savePost = async (event) => {
    event.preventDefault()
    const status = event.nativeEvent.submitter?.value === 'published' ? 'published' : 'draft'
    setSaveStatus(status)
    setError('')
    try {
      const token = window.localStorage.getItem('hashnode-token')
      if (!token) throw new Error('Sign in again to save your story.')
      const payload = {
        title: title.trim(),
        content,
        coverImage: coverImage.trim(),
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        status,
      }
      const response = await fetch(postId ? `/api/posts/${encodeURIComponent(postId)}` : '/api/posts', {
        method: postId ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.message || `Could not save your story (HTTP ${response.status}).`)
      }
      const result = await response.json()
      if (!result?.success || !result.post) {
        throw new Error(result?.message || 'The server returned an invalid saved story.')
      }
      onNavigate('/write')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your story.')
    } finally {
      setSaveStatus('')
    }
  }

  const deletePost = async (post) => {
    if (!window.confirm(`Delete “${post.title || 'Untitled story'}”? This cannot be undone.`)) return
    setError('')
    try {
      const token = window.localStorage.getItem('hashnode-token')
      if (!token) throw new Error('Sign in again to delete this story.')
      const response = await fetch(`/api/posts/${encodeURIComponent(post._id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.message || `Could not delete this story (HTTP ${response.status}).`)
      }
      const result = await response.json()
      if (!result?.success) {
        throw new Error(result?.message || 'The server did not confirm the deletion.')
      }
      setPosts((current) => current.filter((item) => item._id !== post._id))
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this story.')
    }
  }

  return (
    <section className="write-page" aria-labelledby="write-title">
      {isEditor ? (
        <>
          <a className="write-back-link" href="/write" onClick={(event) => {
            if (!isUnmodifiedPrimaryClick(event)) return
            event.preventDefault()
            onNavigate('/write')
          }}>← Your stories</a>
          <h1 id="write-title">{postId ? 'Edit story' : 'Write a story'}</h1>
          <p className="write-intro">{postId ? 'Update your draft or published story.' : 'Write a draft or publish a new story.'}</p>
        </>
      ) : (
        <>
          <h1 id="write-title">Your stories</h1>
          <p className="write-intro">Create, edit, publish, and manage your stories.</p>
          <button className="profile-primary-button write-new-button" type="button" onClick={() => onNavigate('/write/new')}>
            Write a story
          </button>
        </>
      )}
      {error && pageStatus !== 'error' && <p className="write-error" role="alert">{error}</p>}
      {pageStatus === 'loading' ? (
        <div className="empty-state write-status" role="status"><span className="feed-spinner" aria-hidden="true" /><h2>Loading your stories</h2></div>
      ) : pageStatus === 'error' ? (
        <div className="empty-state write-status" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setRetryCount((count) => count + 1)}>Try again</button>
        </div>
      ) : isEditor ? (
        pageStatus === 'success' && (
          <form className="write-form" onSubmit={savePost}>
            <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required /></label>
            <div className="write-content-field">
              <div className="write-content-toolbar">
                <label htmlFor="post-content">Content</label>
                <button
                  className="write-preview-toggle"
                  type="button"
                  aria-pressed={showPreview}
                  onClick={() => setShowPreview((visible) => !visible)}
                >
                  {showPreview ? 'Hide preview' : 'Live preview'}
                </button>
              </div>
              <div className={`write-content-layout${showPreview ? ' has-preview' : ''}`}>
                <textarea
                  id="post-content"
                  className="write-content-editor"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={14}
                  required
                />
                {showPreview && (
                  <section className="write-preview" aria-label="Markdown preview">
                    <h2>Preview</h2>
                    <div className="markdown-content">
                      {content ? <ReactMarkdown>{content}</ReactMarkdown> : <p>Write some Markdown to see a preview.</p>}
                    </div>
                  </section>
                )}
              </div>
            </div>
            <label>Cover image URL<input type="url" value={coverImage} onChange={(event) => setCoverImage(event.target.value)} /></label>
            <label>Tags <span>(comma separated)</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="react, javascript" /></label>
            <div className="write-form-actions">
              <button className="profile-primary-button secondary" type="submit" value="draft" disabled={Boolean(saveStatus)}>{saveStatus === 'draft' ? 'Saving…' : 'Save draft'}</button>
              <button className="profile-primary-button" type="submit" value="published" disabled={Boolean(saveStatus)}>{saveStatus === 'published' ? 'Publishing…' : 'Publish'}</button>
            </div>
          </form>
        )
      ) : pageStatus === 'success' && posts.length === 0 ? (
        <div className="empty-state write-status"><h2>No stories yet</h2><p>Your drafts and published posts will appear here.</p></div>
      ) : pageStatus === 'success' ? (
        <div className="my-post-list">
          {posts.map((post) => (
            <article className="my-post-item" key={post._id}>
              <div><h2>{post.title || 'Untitled story'}</h2><p>{post.status === 'published' ? 'Published' : 'Draft'}</p></div>
              <div className="my-post-actions">
                {post.status === 'published' && <a href={`/posts/${encodeURIComponent(post.slug)}`}>View</a>}
                <button type="button" onClick={() => onNavigate(`/write/${encodeURIComponent(post._id)}`)}>Edit</button>
                <button type="button" className="delete-post-button" onClick={() => deletePost(post)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function RightSidebar({ tags, status, error, onTagClick, onViewAllTags }) {
  const visibleTags = tags.filter((tag) => tag.publishedPostCount > 0).slice(0, 10)
  return (
    <aside className="right-sidebar" id="explore" aria-label="Discover topics">
      <section className="rail-section">
        <div className="rail-heading">
          <h2>Explore topics</h2>
          <a href="/tags" onClick={(event) => {
            if (!isUnmodifiedPrimaryClick(event)) return
            event.preventDefault()
            onViewAllTags()
          }}>See all</a>
        </div>
        <div className="topic-list">
          {status === 'loading' ? <p className="topic-status">Loading topics…</p> : null}
          {status === 'error' ? <p className="topic-status" role="alert">{error}</p> : null}
          {status === 'success' && visibleTags.length === 0 ? <p className="topic-status">No tagged stories yet.</p> : null}
          {visibleTags.map((tag, index) => (
            <a
              href={`/explore?tag=${encodeURIComponent(tag.slug)}`}
              key={tag.slug}
              onClick={(event) => {
                if (!isUnmodifiedPrimaryClick(event)) return
                event.preventDefault()
                onTagClick(tag.slug)
              }}
            >
              <span className={`topic-dot ${['dot-blue', 'dot-yellow', 'dot-purple', 'dot-green'][index % 4]}`} />
              {tag.name}
            </a>
          ))}
        </div>
      </section>
    </aside>
  )
}

function TagsPage({ tags, status, error, onRetry, onTagClick }) {
  return (
    <section className="tags-page">
      <div className="feed-heading">
        <div>
          <p className="eyebrow">Explore the community</p>
          <h1>All tags<span className="heading-period">.</span></h1>
          <p className="feed-subtitle">Browse topics and find published stories to read.</p>
        </div>
      </div>
      {status === 'loading' && (
        <div className="empty-state feed-status" role="status">
          <span className="feed-spinner" aria-hidden="true" />
          <h2>Loading tags</h2>
          <p>Fetching topics from the community.</p>
        </div>
      )}
      {status === 'error' && (
        <div className="empty-state feed-status" role="alert">
          <div className="empty-state-icon"><Icon name="tag" size={22} /></div>
          <h2>Tags couldn’t be loaded</h2>
          <p>{error}</p>
          <button type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {status === 'success' && tags.length === 0 && (
        <div className="empty-state feed-status">
          <div className="empty-state-icon"><Icon name="tag" size={22} /></div>
          <h2>No tags yet</h2>
          <p>Topics will appear here when stories are published with tags.</p>
        </div>
      )}
      {status === 'success' && tags.length > 0 && (
        <div className="tag-directory-grid">
          {tags.map((tag) => (
            <a
              className="tag-directory-card"
              href={`/explore?tag=${encodeURIComponent(tag.slug)}`}
              key={tag.slug}
              onClick={(event) => {
                if (!isUnmodifiedPrimaryClick(event)) return
                event.preventDefault()
                onTagClick(tag.slug)
              }}
            >
              <span className="tag-directory-name">#{tag.name}</span>
              <span className="tag-directory-count">
                {tag.publishedPostCount} published {tag.publishedPostCount === 1 ? 'post' : 'posts'}
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  )
}

function App() {
  const [currentSlug, setCurrentSlug] = useState(getPostSlugFromPath)
  const [currentProfileUsername, setCurrentProfileUsername] = useState(getProfileUsernameFromPath)
  const [pathname, setPathname] = useState(window.location.pathname)
  const [currentUser, setCurrentUser] = useState(null)
  const [currentUserError, setCurrentUserError] = useState('')
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem('hashnode-token'))
    } catch {
      return false
    }
  })
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('hashnode-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const [activeItem, setActiveItem] = useState(() =>
    /^\/tags\/?$/.test(window.location.pathname)
      ? 'Tags'
      : window.location.pathname === '/explore' ? 'Explore'
        : /^\/bookmarks\/?$/.test(window.location.pathname) ? 'Bookmarks' : 'Home'
  )
  const [activeTab, setActiveTab] = useState(() => window.location.pathname === '/explore' ? 'Latest' : 'Featured')
  const [search, setSearch] = useState('')
  const [postSort, setPostSort] = useState('latest')
  const [selectedTag, setSelectedTag] = useState(() => new URLSearchParams(window.location.search).get('tag') || '')
  const [availableTags, setAvailableTags] = useState([])
  const [tagsStatus, setTagsStatus] = useState('loading')
  const [tagsError, setTagsError] = useState('')
  const [tagsRetryCount, setTagsRetryCount] = useState(0)
  const [followingUsernames, setFollowingUsernames] = useState([])
  const [followingError, setFollowingError] = useState('')
  const [followingRevision, setFollowingRevision] = useState(0)
  const [likedPosts, setLikedPosts] = useState([])
  const [bookmarkedPosts, setBookmarkedPosts] = useState([])
  const [pendingInteractions, setPendingInteractions] = useState([])
  const [interactionError, setInteractionError] = useState('')
  const [savedPosts, setSavedPosts] = useState([])
  const [savedPostsStatus, setSavedPostsStatus] = useState('loading')
  const [savedPostsError, setSavedPostsError] = useState('')
  const [savedPostsRetryCount, setSavedPostsRetryCount] = useState(0)
  const [posts, setPosts] = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState('')
  const [feedStatus, setFeedStatus] = useState('loading')
  const [feedError, setFeedError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const loadMoreControllerRef = useRef(null)
  const feedFilterKeyRef = useRef('')
  const authPage = pathname.match(/^\/(login|register)\/?$/)?.[1] || ''
  const writePostId = getWritePostIdFromPath()
  const isWriteRoute = /^\/write(?:\/|$)/.test(pathname)
  const isWriteEditor = pathname === '/write/new' || Boolean(writePostId)
  const isTagsPage = /^\/tags\/?$/.test(pathname)
  const isBookmarksPage = /^\/bookmarks\/?$/.test(pathname)
  const selectedTagDetails = availableTags.find((tag) =>
    tag.slug === selectedTag ||
    tag.name.toLowerCase() === selectedTag.toLowerCase()
  )
  const selectedTagSlug = selectedTagDetails?.slug || selectedTag
  const handleSearchChange = (value) => {
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    feedFilterKeyRef.current = JSON.stringify([selectedTagSlug, value.trim(), postSort])
    setSearch(value)
    setFeedStatus('loading')
    setHasMore(false)
    setIsLoadingMore(false)
    setLoadMoreError('')
  }

  const handleSortChange = (value) => {
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    feedFilterKeyRef.current = JSON.stringify([selectedTagSlug, search.trim(), value])
    setPostSort(value)
    setCurrentPage(1)
    setFeedStatus('loading')
    setFeedError('')
    setHasMore(false)
    setIsLoadingMore(false)
    setLoadMoreError('')
  }

  useEffect(() => {
    const now = new Date()
    const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(
      () => setCurrentDate(new Date()),
      nextDay.getTime() - now.getTime(),
    )
    return () => window.clearTimeout(timer)
  }, [currentDate])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem('hashnode-theme', theme)
    } catch {
      // Theme remains active for this session when storage is unavailable.
    }
  }, [theme])

  useEffect(() => {
    const controller = new AbortController()

    const loadTags = async () => {
      try {
        const response = await fetch('/api/tags', { signal: controller.signal })
        if (!response.ok) throw new Error(`Could not load topics (HTTP ${response.status}).`)
        const result = await response.json()
        if (!result?.success || !Array.isArray(result.tags)) {
          throw new Error(result?.message || 'The server returned an invalid topics response.')
        }
        setAvailableTags(result.tags)
        setTagsStatus('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        setTagsError(error instanceof Error ? error.message : 'Could not load topics.')
        setTagsStatus('error')
      }
    }

    loadTags()
    return () => controller.abort()
  }, [tagsRetryCount])

  useEffect(() => {
    const syncRoute = () => {
      const currentPath = window.location.pathname
      setPathname(currentPath)
      setCurrentSlug(getPostSlugFromPath())
      setCurrentProfileUsername(getProfileUsernameFromPath())
      setSearch('')
      const nextTag = new URLSearchParams(window.location.search).get('tag') || ''
      setSelectedTag(nextTag)
      loadMoreControllerRef.current?.abort()
      loadMoreControllerRef.current = null
      feedFilterKeyRef.current = JSON.stringify([nextTag, '', postSort])
      setHasMore(false)
      setIsLoadingMore(false)
      setLoadMoreError('')
      setFeedStatus('loading')
      setFeedError('')
      if (currentPath === '/explore') {
        setActiveItem('Explore')
        setActiveTab('Latest')
      } else if (/^\/tags\/?$/.test(currentPath)) {
        setActiveItem('Tags')
      } else if (/^\/bookmarks\/?$/.test(currentPath)) {
        setActiveItem('Bookmarks')
      } else if (currentPath === '/') {
        setActiveItem('Home')
        setActiveTab('Featured')
      }
    }
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [postSort])

  const navigateTo = (path) => {
    window.history.pushState({}, '', path)
    setPathname(window.location.pathname)
    setCurrentSlug(getPostSlugFromPath())
    setCurrentProfileUsername(getProfileUsernameFromPath())
    setSearch('')
    const nextTag = new URLSearchParams(window.location.search).get('tag') || ''
    setSelectedTag(nextTag)
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    feedFilterKeyRef.current = JSON.stringify([nextTag, '', postSort])
    setFeedStatus('loading')
    setHasMore(false)
    setIsLoadingMore(false)
    setLoadMoreError('')
    if (window.location.pathname === '/explore') {
      setActiveItem('Explore')
      setActiveTab('Latest')
    } else if (/^\/tags\/?$/.test(window.location.pathname)) {
      setActiveItem('Tags')
    } else if (/^\/bookmarks\/?$/.test(window.location.pathname)) {
      setActiveItem('Bookmarks')
    } else if (window.location.pathname === '/') {
      setActiveItem('Home')
      setActiveTab('Featured')
    }
    window.scrollTo(0, 0)
  }

  const selectTag = (tagSlug) => {
    const path = tagSlug ? `/explore?tag=${encodeURIComponent(tagSlug)}` : '/explore'
    window.history.pushState({}, '', path)
    setPathname('/explore')
    setCurrentSlug('')
    setCurrentProfileUsername('')
    setSelectedTag(tagSlug)
    loadMoreControllerRef.current?.abort()
    loadMoreControllerRef.current = null
    feedFilterKeyRef.current = JSON.stringify([tagSlug, search.trim(), postSort])
    setFeedStatus('loading')
    setFeedError('')
    setHasMore(false)
    setIsLoadingMore(false)
    setLoadMoreError('')
    setActiveItem('Explore')
    setActiveTab('Latest')
    window.scrollTo(0, 0)
  }

  const openPost = (slug) => {
    window.history.pushState({}, '', `/posts/${encodeURIComponent(slug)}`)
    setPathname(window.location.pathname)
    setCurrentSlug(slug)
    setCurrentProfileUsername('')
    window.scrollTo(0, 0)
  }

  const navigateToProfile = (username) => {
    if (!username) return
    window.history.pushState({}, '', `/users/${encodeURIComponent(username)}`)
    setPathname(window.location.pathname)
    setCurrentSlug('')
    setCurrentProfileUsername(username)
    window.scrollTo(0, 0)
  }

  const returnToFeed = () => {
    navigateTo('/')
  }

  const handleLoginSuccess = () => {
    setIsAuthenticated(true)
    const requestedPath = new URLSearchParams(window.location.search).get('next')
    navigateTo(requestedPath && requestedPath.startsWith('/')
      ? requestedPath
      : isBookmarksPage ? '/bookmarks' : isWriteRoute ? '/write' : '/')
  }

  const handleLogout = () => {
    window.localStorage.removeItem('hashnode-token')
    setIsAuthenticated(false)
    setCurrentUser(null)
    setCurrentUserError('')
    setFollowingUsernames([])
    setFollowingError('')
    setLikedPosts([])
    setBookmarkedPosts([])
    setSavedPosts([])
    setPendingInteractions([])
    setInteractionError('')
    window.history.pushState({}, '', '/login')
    setPathname('/login')
    setCurrentSlug('')
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined
    }

    const controller = new AbortController()
    const loadCurrentUser = async () => {
      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) {
          setIsAuthenticated(false)
          return
        }
        const response = await fetch('/api/users/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => null)
          throw new Error(result?.message || `Could not load your account (HTTP ${response.status}).`)
        }
        const result = await response.json()
        if (!result?.success || !result.user) {
          throw new Error(result?.message || 'The server returned an invalid account response.')
        }
        setCurrentUser(result.user)
        setCurrentUserError('')
      } catch (error) {
        if (error.name !== 'AbortError') {
          setCurrentUser(null)
          setCurrentUserError(error instanceof Error ? error.message : 'Could not load your account.')
          if (error.message.includes('token') || error.message.includes('Authentication')) {
            window.localStorage.removeItem('hashnode-token')
            setIsAuthenticated(false)
            setFollowingUsernames([])
            setLikedPosts([])
            setBookmarkedPosts([])
            setSavedPosts([])
          }
        }
      }
    }

    loadCurrentUser()
    return () => controller.abort()
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || !currentUser) return undefined

    const controller = new AbortController()
    const loadInteractions = async () => {
      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) throw new Error('Your sign-in has expired.')
        const response = await fetch('/api/posts/mine/interactions', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => null)
          throw new Error(result?.message || `Could not load your saved actions (HTTP ${response.status}).`)
        }
        const result = await response.json()
        if (
          !result?.success ||
          !Array.isArray(result.likedPostIds) ||
          !Array.isArray(result.bookmarkedPostIds)
        ) {
          throw new Error('The server returned an invalid saved actions response.')
        }
        setLikedPosts(result.likedPostIds)
        setBookmarkedPosts(result.bookmarkedPostIds)
        setInteractionError('')
      } catch (error) {
        if (error.name !== 'AbortError') {
          setInteractionError(error instanceof Error ? error.message : 'Could not load your saved actions.')
        }
      }
    }

    loadInteractions()
    return () => controller.abort()
  }, [currentUser, isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.username) {
      return undefined
    }

    const controller = new AbortController()
    const loadFollowing = async () => {
      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) throw new Error('Your sign-in has expired.')
        const response = await fetch(`/api/users/${encodeURIComponent(currentUser.username)}/following`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => null)
          throw new Error(result?.message || `Could not load your following list (HTTP ${response.status}).`)
        }
        const result = await response.json()
        if (!result?.success || !Array.isArray(result.following)) {
          throw new Error(result?.message || 'The server returned an invalid following list.')
        }
        setFollowingUsernames(result.following.map((user) => user.username).filter(Boolean))
        setFollowingError('')
      } catch (error) {
        if (error.name !== 'AbortError') {
          setFollowingUsernames([])
          setFollowingError(error instanceof Error ? error.message : 'Could not load your following list.')
        }
      }
    }

    loadFollowing()
    return () => controller.abort()
  }, [currentUser, followingRevision, isAuthenticated])

  useEffect(() => {
    if (!isBookmarksPage || !isAuthenticated) return undefined

    const controller = new AbortController()
    const loadSavedPosts = async () => {
      setSavedPostsStatus('loading')
      setSavedPostsError('')

      try {
        const token = window.localStorage.getItem('hashnode-token')
        if (!token) throw new Error('Your sign-in has expired.')
        const response = await fetch('/api/posts/mine/bookmarks', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => null)
          throw new Error(result?.message || `Could not load your bookmarks (HTTP ${response.status}).`)
        }
        const result = await response.json()
        if (!result?.success || !Array.isArray(result.posts)) {
          throw new Error(result?.message || 'The server returned an invalid bookmarks response.')
        }
        setSavedPosts(result.posts.filter(isPublishedApiPost).map(mapApiPost))
        setSavedPostsStatus('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        setSavedPostsError(error instanceof Error ? error.message : 'Could not load your bookmarks.')
        setSavedPostsStatus('error')
      }
    }

    loadSavedPosts()
    return () => controller.abort()
  }, [isBookmarksPage, isAuthenticated, savedPostsRetryCount])

  useEffect(() => {
    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort()
      loadMoreControllerRef.current = null
    }

    const searchTerm = search.trim()
    const filterKey = JSON.stringify([selectedTagSlug, searchTerm, postSort])
    feedFilterKeyRef.current = filterKey

    if (currentSlug || currentProfileUsername || authPage || isWriteRoute || isTagsPage || isBookmarksPage) return undefined
    if (selectedTag && tagsStatus === 'loading') return undefined

    const controller = new AbortController()
    const tagSlug = selectedTagSlug

    const loadPosts = async () => {
      setFeedStatus('loading')
      setFeedError('')
      setPosts([])
      setCurrentPage(1)
      setHasMore(false)
      setIsLoadingMore(false)
      setLoadMoreError('')

      try {
        const response = await fetch(
          getPublicPostsUrl(1, searchTerm, tagSlug, postSort),
          { signal: controller.signal },
        )

        if (!response.ok) {
          throw new Error(`Could not load stories (HTTP ${response.status}).`)
        }

        const result = await response.json()

        if (
          !result.success ||
          !Array.isArray(result.posts) ||
          typeof result.hasMore !== 'boolean'
        ) {
          throw new Error('The server returned an invalid stories response.')
        }

        setPosts(appendUniquePosts(
          [],
          result.posts.filter(isPublishedApiPost).map(mapApiPost),
        ))
        setCurrentPage(1)
        setHasMore(result.hasMore)
        setFeedStatus('success')
      } catch (error) {
        if (error.name === 'AbortError') return
        setFeedError(error instanceof Error ? error.message : 'Could not load stories.')
        setFeedStatus('error')
      }
    }

    const debounce = window.setTimeout(loadPosts, 300)
    return () => {
      window.clearTimeout(debounce)
      controller.abort()
    }
  }, [authPage, currentProfileUsername, currentSlug, isBookmarksPage, isTagsPage, isWriteRoute, postSort, retryCount, search, selectedTag, selectedTagSlug, tagsStatus])

  const loadMorePosts = async () => {
    if (!hasMore || loadMoreControllerRef.current) return

    const controller = new AbortController()
    const page = currentPage + 1
    const searchTerm = search.trim()
    const filterKey = JSON.stringify([selectedTagSlug, searchTerm, postSort])
    loadMoreControllerRef.current = controller
    setIsLoadingMore(true)
    setLoadMoreError('')

    try {
      const response = await fetch(
        getPublicPostsUrl(page, searchTerm, selectedTagSlug, postSort),
        { signal: controller.signal },
      )
      if (!response.ok) {
        throw new Error(`Could not load more stories (HTTP ${response.status}).`)
      }

      const result = await response.json()
      if (
        !result.success ||
        !Array.isArray(result.posts) ||
        typeof result.hasMore !== 'boolean'
      ) {
        throw new Error('The server returned an invalid stories response.')
      }
      if (feedFilterKeyRef.current !== filterKey) return

      const nextPosts = result.posts
        .filter(isPublishedApiPost)
        .map(mapApiPost)
      setPosts((currentPosts) => appendUniquePosts(currentPosts, nextPosts))
      setCurrentPage(page)
      setHasMore(result.hasMore)
    } catch (error) {
      if (error.name === 'AbortError') return
      setLoadMoreError(error instanceof Error ? error.message : 'Could not load more stories.')
    } finally {
      if (loadMoreControllerRef.current === controller) {
        loadMoreControllerRef.current = null
        setIsLoadingMore(false)
      }
    }
  }

  const visiblePosts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return posts.filter((post) => {
      const matchesQuery = !query || [
        post.author,
        post.username,
        post.title,
        post.description,
        ...post.tags,
      ].join(' ').toLowerCase().includes(query)
      const matchesTab = activeTab !== 'Following' || followingUsernames.includes(post.username)
      return matchesQuery && matchesTab
    })
  }, [activeTab, followingUsernames, posts, search])

  const updateInteraction = async (id, interaction, isActive) => {
    if (!isAuthenticated) {
      navigateTo(`/login?next=${encodeURIComponent(`${pathname}${window.location.search}`)}`)
      return
    }

    const pendingKey = `${interaction}-${id}`
    setPendingInteractions((current) => [...current, pendingKey])
    setInteractionError('')
    try {
      const token = window.localStorage.getItem('hashnode-token')
      if (!token) throw new Error('Your sign-in has expired.')
      const response = await fetch(`/api/posts/${encodeURIComponent(id)}/${interaction}`, {
        method: isActive ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.message || `Could not update this ${interaction} (HTTP ${response.status}).`)
      }
      const result = await response.json()
      if (!result?.success || typeof result[interaction === 'like' ? 'liked' : 'bookmarked'] !== 'boolean') {
        throw new Error('The server returned an invalid interaction response.')
      }
      if (interaction === 'like' && (!Number.isInteger(result.count) || result.count < 0)) {
        throw new Error('The server returned an invalid like count.')
      }

      if (interaction === 'like') {
        setLikedPosts((current) => result.liked
          ? current.includes(id) ? current : [...current, id]
          : current.filter((postId) => postId !== id))
        setPosts((current) => current.map((post) => post.id === id
          ? { ...post, likes: result.count }
          : post))
      } else {
        setBookmarkedPosts((current) => result.bookmarked
          ? current.includes(id) ? current : [...current, id]
          : current.filter((postId) => postId !== id))
        if (!result.bookmarked) {
          setSavedPosts((current) => current.filter((post) => post.id !== id))
        }
      }
    } catch (error) {
      setInteractionError(error instanceof Error ? error.message : `Could not update this ${interaction}.`)
    } finally {
      setPendingInteractions((current) => current.filter((key) => key !== pendingKey))
    }
  }

  const selectedTagName = selectedTagDetails?.name || selectedTag
  const selectedTagCount = Number.isFinite(selectedTagDetails?.publishedPostCount)
    ? selectedTagDetails.publishedPostCount
    : feedStatus === 'success' ? posts.length : null

  if (authPage || ((isWriteRoute || isBookmarksPage) && !isAuthenticated)) {
    return (
      <div className="app-shell auth-shell">
        <AuthPage
          page={authPage || 'login'}
          theme={theme}
          onToggleTheme={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
          onLoginSuccess={handleLoginSuccess}
        />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <Header
        search={search}
        setSearch={handleSearchChange}
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
        isAuthenticated={isAuthenticated}
        currentUser={currentUser}
        onLogout={handleLogout}
        onNavigateProfile={navigateToProfile}
        onNavigate={navigateTo}
        pathname={pathname}
      />
      <div className="page-layout">
        <Sidebar
          activeItem={activeItem}
          onNavigate={(item) => {
            if (item === 'Home') navigateTo('/')
            if (item === 'Explore') navigateTo('/explore')
            if (item === 'Tags') navigateTo('/tags')
            if (item === 'Bookmarks') navigateTo('/bookmarks')
            if (item === 'Following') {
              navigateTo('/')
              setActiveTab('Following')
              setActiveItem('Following')
            }
          }}
          onWrite={() => navigateTo(isAuthenticated ? '/write' : '/login?next=%2Fwrite')}
        />
        <main className="feed-column" id="feed">
          {currentSlug ? (
            <PostDetail
              slug={currentSlug}
              onBack={returnToFeed}
              onNavigateProfile={navigateToProfile}
              isAuthenticated={isAuthenticated}
              currentUser={currentUser}
            />
          ) : currentProfileUsername ? (
            <ProfilePage
              key={currentProfileUsername}
              username={currentProfileUsername}
              currentUser={currentUser}
              currentUserError={currentUserError}
              isAuthenticated={isAuthenticated}
              onOpenPost={openPost}
              onNavigateProfile={navigateToProfile}
              onFollowChange={() => setFollowingRevision((revision) => revision + 1)}
            />
          ) : isWriteRoute ? (
            <WritePage
              key={pathname}
              postId={writePostId}
              isEditor={isWriteEditor}
              onNavigate={navigateTo}
            />
          ) : isTagsPage ? (
            <TagsPage
              tags={availableTags}
              status={tagsStatus}
              error={tagsError}
              onRetry={() => {
                setTagsStatus('loading')
                setTagsError('')
                setTagsRetryCount((revision) => revision + 1)
              }}
              onTagClick={selectTag}
            />
          ) : isBookmarksPage ? (
            <>
              <div className="feed-heading">
                <div>
                  <p className="eyebrow">YOUR LIBRARY</p>
                  <h1>Bookmarks<span className="heading-period">.</span></h1>
                  <p className="feed-subtitle">Stories you’ve saved for later.</p>
                </div>
              </div>
              {interactionError && <p className="interaction-error" role="alert">{interactionError}</p>}
              {savedPostsStatus === 'loading' ? (
                <div className="empty-state feed-status" role="status">
                  <span className="feed-spinner" aria-hidden="true" />
                  <h2>Loading bookmarks</h2>
                  <p>Fetching your saved stories.</p>
                </div>
              ) : savedPostsStatus === 'error' ? (
                <div className="empty-state feed-status" role="alert">
                  <div className="empty-state-icon"><Icon name="bookmark" size={22} /></div>
                  <h2>Bookmarks couldn’t be loaded</h2>
                  <p>{savedPostsError}</p>
                  <button type="button" onClick={() => {
                    setSavedPostsStatus('loading')
                    setSavedPostsRetryCount((count) => count + 1)
                  }}>Try again</button>
                </div>
              ) : savedPosts.length === 0 ? (
                <div className="empty-state feed-status">
                  <div className="empty-state-icon"><Icon name="bookmark" size={22} /></div>
                  <h2>No bookmarks yet</h2>
                  <p>Save stories you want to come back to and they’ll show up here.</p>
                  <button type="button" onClick={() => navigateTo('/explore')}>Explore stories</button>
                </div>
              ) : (
                <div className="post-list">
                  {savedPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      tagOptions={availableTags}
                      isLiked={likedPosts.includes(post.id)}
                      isBookmarked={bookmarkedPosts.includes(post.id)}
                      isPending={pendingInteractions.includes(`like-${post.id}`) || pendingInteractions.includes(`bookmark-${post.id}`)}
                      onLike={(id, isActive) => updateInteraction(id, 'like', isActive)}
                      onBookmark={(id, isActive) => updateInteraction(id, 'bookmark', isActive)}
                      onOpenPost={openPost}
                      onNavigateProfile={navigateToProfile}
                      onTagClick={selectTag}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
          <div className="feed-heading">
            <div>
              {selectedTag ? (
                <>
                  <p className="eyebrow">Tag details</p>
                  <h1>#{selectedTagName}<span className="heading-period">.</span></h1>
                  <p className="feed-subtitle">
                    {selectedTagCount === null
                      ? 'Loading published post count…'
                      : `${selectedTagCount} published ${selectedTagCount === 1 ? 'post' : 'posts'}`}
                  </p>
                </>
              ) : (
                <>
                  <p className="eyebrow">
                    {currentDate.toLocaleDateString(undefined, {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                    }).toUpperCase()}
                  </p>
                  <h1>{pathname === '/explore' ? 'Explore stories' : 'Your feed'}<span className="heading-period">.</span></h1>
                  <p className="feed-subtitle">{pathname === '/explore' ? 'Discover published stories from the community.' : 'Ideas and insights from developers you follow.'}</p>
                </>
              )}
            </div>
            {selectedTag ? (
              <a className="tag-back-link" href="/tags" onClick={(event) => {
                if (!isUnmodifiedPrimaryClick(event)) return
                event.preventDefault()
                navigateTo('/tags')
              }}>← Back to Tags</a>
            ) : (
              <button className="filter-button" type="button" aria-label="Feed options">
                <Icon name="menu" size={17} />
              </button>
            )}
          </div>
          <div className="feed-toolbar">
            <div className="feed-tabs" role="tablist" aria-label="Feed type">
              {['Featured', 'Following', 'Latest'].map((tab) => (
                <button
                  className={`feed-tab ${activeTab === tab ? 'active' : ''}`}
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                  {tab === 'Featured' && <span className="featured-spark">✦</span>}
                </button>
              ))}
            </div>
            <label className="feed-sort">
              <span>Sort by</span>
              <select value={postSort} onChange={(event) => handleSortChange(event.target.value)}>
                <option value="latest">Latest</option>
                <option value="oldest">Oldest</option>
                <option value="popular">Most Popular</option>
              </select>
            </label>
          </div>
          {interactionError && <p className="interaction-error" role="alert">{interactionError}</p>}
          {feedStatus === 'loading' ? (
            <div className="empty-state feed-status" role="status">
              <span className="feed-spinner" aria-hidden="true" />
              <h2>Loading stories</h2>
              <p>Fetching the latest published posts.</p>
            </div>
          ) : feedStatus === 'error' ? (
            <div className="empty-state feed-status" role="alert">
              <div className="empty-state-icon"><Icon name="search" size={22} /></div>
              <h2>Stories couldn’t be loaded</h2>
              <p>{feedError}</p>
              <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
                Try again
              </button>
            </div>
          ) : posts.length === 0 ? (
            <div className="empty-state feed-status">
              <div className="empty-state-icon"><Icon name="write" size={22} /></div>
              <h2>{selectedTag ? 'No stories found for this topic' : search.trim() ? 'No stories found' : 'No published stories yet'}</h2>
              <p>{selectedTag ? 'Try another topic or clear the selected tag.' : search.trim() ? 'Try a different search, or explore the latest stories from the community.' : 'Check back soon for stories from the community.'}</p>
              {selectedTag && <button type="button" onClick={() => selectTag('')}>Clear topic</button>}
              {!selectedTag && search.trim() && <button type="button" onClick={() => handleSearchChange('')}>Clear search</button>}
            </div>
          ) : visiblePosts.length ? (
            <div className="post-list">
              {visiblePosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  tagOptions={availableTags}
                  isLiked={likedPosts.includes(post.id)}
                  isBookmarked={bookmarkedPosts.includes(post.id)}
                  isPending={pendingInteractions.includes(`like-${post.id}`) || pendingInteractions.includes(`bookmark-${post.id}`)}
                  onLike={(id, isActive) => updateInteraction(id, 'like', isActive)}
                  onBookmark={(id, isActive) => updateInteraction(id, 'bookmark', isActive)}
                  onOpenPost={openPost}
                  onNavigateProfile={navigateToProfile}
                  onTagClick={selectTag}
                />
              ))}
            </div>
          ) : activeTab === 'Following' ? (
            <div className="empty-state">
              <div className="empty-state-icon"><Icon name="users" size={22} /></div>
              <h2>{followingError ? 'Following feed couldn’t be loaded' : isAuthenticated ? 'No stories from followed authors yet' : 'Sign in to see your following feed'}</h2>
              <p>{followingError || (isAuthenticated ? 'Published stories from the authors you follow will appear here.' : 'Follow authors to build a feed of their published stories.')}</p>
              {followingError && <button type="button" onClick={() => setFollowingRevision((revision) => revision + 1)}>Try again</button>}
              {!isAuthenticated && <a className="profile-primary-button" href="/login">Sign in</a>}
              <button type="button" onClick={() => { handleSearchChange(''); selectTag(''); setActiveTab('Featured') }}>Show all stories</button>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon"><Icon name="search" size={22} /></div>
              <h2>No stories found</h2>
              <p>Try a different search, or explore the latest stories from the community.</p>
              <button type="button" onClick={() => { handleSearchChange(''); selectTag(''); setActiveTab('Featured') }}>Clear filters</button>
            </div>
          )}
          {feedStatus === 'success' && hasMore && (
            <div className="load-more-container">
              {loadMoreError && <p className="load-more-error" role="alert">{loadMoreError}</p>}
              <button
                className="load-more-button"
                type="button"
                disabled={isLoadingMore}
                onClick={loadMorePosts}
              >
                {isLoadingMore ? 'Loading more stories…' : loadMoreError ? 'Try again' : 'Load More'}
              </button>
            </div>
          )}
          {feedStatus === 'success' && posts.length > 0 && !hasMore && (
            <div className="feed-end">You’re all caught up <span aria-hidden="true">✦</span></div>
          )}
            </>
          )}
        </main>
        <RightSidebar
          tags={availableTags}
          status={tagsStatus}
          error={tagsError}
          onTagClick={selectTag}
          onViewAllTags={() => navigateTo('/tags')}
        />
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map((item) => (
          <button
            className={activeItem === item.label ? 'active' : ''}
            key={item.label}
            type="button"
            aria-label={item.label}
            onClick={() => {
              if (item.label === 'Home') navigateTo('/')
              if (item.label === 'Explore') navigateTo('/explore')
              if (item.label === 'Tags') navigateTo('/tags')
              if (item.label === 'Bookmarks') navigateTo('/bookmarks')
              if (item.label === 'Following') {
                navigateTo('/')
                setActiveTab('Following')
                setActiveItem('Following')
              }
            }}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
