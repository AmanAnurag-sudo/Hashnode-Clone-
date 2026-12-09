import { useEffect, useState } from 'react'

const avatarColors = ['avatar-lilac', 'avatar-sky', 'avatar-peach', 'avatar-mint']

function getInitials(name) {
  return String(name || 'Community author')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'CA'
}

function getAuthHeaders() {
  const token = window.localStorage.getItem('hashnode-token')
  if (!token) {
    throw new Error('Your sign-in has expired. Sign in again to follow this author.')
  }
  return { Authorization: `Bearer ${token}` }
}

async function getResponseData(response, fallbackMessage) {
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

function ProfileAvatar({ user, size = 'large' }) {
  const [imageFailed, setImageFailed] = useState(false)
  const color = avatarColors[
    Array.from(String(user._id || user.username || ''))
      .reduce((sum, character) => sum + character.charCodeAt(0), 0) % avatarColors.length
  ]

  return (
    <div className={`avatar profile-avatar ${size === 'small' ? 'profile-avatar-small' : ''} ${color}`}>
      {user.profileImage && !imageFailed ? (
        <img src={user.profileImage} alt="" onError={() => setImageFailed(true)} />
      ) : getInitials(user.name)}
    </div>
  )
}

function ProfilePage({ username, currentUser, currentUserError, isAuthenticated, onOpenPost, onNavigateProfile, onFollowChange }) {
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [followStateStatus, setFollowStateStatus] = useState('loading')
  const [followStateRetry, setFollowStateRetry] = useState(0)
  const [followStatus, setFollowStatus] = useState('')
  const [followError, setFollowError] = useState('')
  const [isUpdatingFollow, setIsUpdatingFollow] = useState(false)
  const [activeList, setActiveList] = useState('')
  const [listUsers, setListUsers] = useState([])
  const [listStatus, setListStatus] = useState('idle')
  const [listError, setListError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editError, setEditError] = useState('')

  const isOwnProfile = Boolean(
    currentUser &&
    (currentUser.username === username || (profile?._id && profile._id === currentUser._id)),
  )

  useEffect(() => {
    const controller = new AbortController()

    const loadProfile = async () => {
      setStatus('loading')
      setError('')
      setProfile(null)
      setIsFollowing(false)
      setActiveList('')
      setListUsers([])
      setListStatus('idle')

      try {
        const response = await fetch(`/api/users/${encodeURIComponent(username)}`, {
          signal: controller.signal,
        })
        const result = await getResponseData(response, 'Could not load this profile.')

        if (!result.user || typeof result.user !== 'object' || !Array.isArray(result.posts)) {
          throw new Error('The server returned an invalid profile response.')
        }

        setProfile({ ...result.user, posts: result.posts })
        setStatus('success')
      } catch (loadError) {
        if (loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Could not load this profile.')
        setStatus('error')
      }
    }

    loadProfile()
    return () => controller.abort()
  }, [retryCount, username])

  useEffect(() => {
    if (!isAuthenticated || !currentUser?.username || isOwnProfile) {
      return undefined
    }

    const controller = new AbortController()
    const loadFollowing = async () => {
      try {
        setFollowError('')
        const response = await fetch(
          `/api/users/${encodeURIComponent(currentUser.username)}/following`,
          { signal: controller.signal },
        )
        const result = await getResponseData(response, 'Could not load your following list.')
        if (!Array.isArray(result.following)) {
          throw new Error('The server returned an invalid following list.')
        }
        setIsFollowing(result.following.some((user) => user.username === username))
        setFollowStateStatus('ready')
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setFollowError(loadError instanceof Error ? loadError.message : 'Could not check follow status.')
          setFollowStateStatus('error')
        }
      }
    }

    loadFollowing()
    return () => controller.abort()
  }, [currentUser, followStateRetry, isAuthenticated, isOwnProfile, username])

  const loadList = async (listName) => {
    setActiveList(listName)
    setListStatus('loading')
    setListError('')

    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(username)}/${listName}`,
      )
      const result = await getResponseData(response, `Could not load ${listName}.`)
      const users = result[listName]

      if (!Array.isArray(users)) {
        throw new Error(`The server returned an invalid ${listName} list.`)
      }

      setListUsers(users)
      setListStatus('success')
    } catch (loadError) {
      setListError(loadError instanceof Error ? loadError.message : `Could not load ${listName}.`)
      setListStatus('error')
    }
  }

  const toggleFollow = async () => {
    if (!isAuthenticated || !currentUser || followStateStatus !== 'ready') return

    setIsUpdatingFollow(true)
    setFollowError('')
    setFollowStatus('')

    try {
      const response = await fetch(
        `/api/users/${encodeURIComponent(username)}/follow`,
        {
          method: isFollowing ? 'DELETE' : 'POST',
          headers: getAuthHeaders(),
        },
      )
      const result = await getResponseData(
        response,
        `Could not ${isFollowing ? 'unfollow' : 'follow'} this user.`,
      )

      const nextFollowing = !isFollowing
      setIsFollowing(nextFollowing)
      const changed = result.message === (
        nextFollowing ? 'User followed successfully' : 'User unfollowed successfully'
      )
      if (changed) {
        setProfile((current) => current && ({
          ...current,
          followerCount: Math.max(0, (current.followerCount || 0) + (nextFollowing ? 1 : -1)),
        }))
      }
      setFollowStatus(nextFollowing ? 'You are now following this author.' : 'You unfollowed this author.')
      onFollowChange()

      if (activeList === 'followers') {
        await loadList('followers')
      }
    } catch (actionError) {
      setFollowError(actionError instanceof Error ? actionError.message : 'Could not update follow status.')
    } finally {
      setIsUpdatingFollow(false)
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setEditError('')
    const formData = new FormData(event.currentTarget)
    const payload = {
      name: String(formData.get('name') || '').trim(),
      bio: String(formData.get('bio') || '').trim(),
      profileImage: String(formData.get('profileImage') || '').trim(),
    }

    try {
      const response = await fetch('/api/users/profile', {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const result = await getResponseData(response, 'Could not update your profile.')
      if (!result.user || typeof result.user !== 'object') {
        throw new Error('The server returned an invalid updated profile.')
      }

      setProfile((current) => ({ ...current, ...result.user, _id: current._id }))
      setIsEditing(false)
    } catch (saveError) {
      setEditError(saveError instanceof Error ? saveError.message : 'Could not update your profile.')
    } finally {
      setIsSaving(false)
    }
  }

  if (status === 'loading') {
    return (
      <div className="empty-state profile-status" role="status">
        <span className="feed-spinner" aria-hidden="true" />
        <h2>Loading profile</h2>
        <p>Fetching @{username}’s profile and published stories.</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="empty-state profile-status" role="alert">
        <h2>Profile couldn’t be loaded</h2>
        <p>{error}</p>
        <button type="button" onClick={() => setRetryCount((count) => count + 1)}>Try again</button>
      </div>
    )
  }

  return (
    <section className="profile-page" aria-labelledby="profile-name">
      <header className="profile-header">
        <ProfileAvatar user={profile} />
        <div className="profile-identity">
          <h1 id="profile-name">{profile.name}</h1>
          <p>@{profile.username}</p>
          <div className="profile-stats">
            <button type="button" onClick={() => loadList('followers')}>
              <strong>{profile.followerCount || 0}</strong> followers
            </button>
            <button type="button" onClick={() => loadList('following')}>
              <strong>{profile.followingCount || 0}</strong> following
            </button>
          </div>
        </div>
        <div className="profile-actions">
          {isOwnProfile ? (
            <button className="profile-primary-button" type="button" onClick={() => {
              setIsEditing((editing) => !editing)
              setEditError('')
            }}>
              {isEditing ? 'Cancel editing' : 'Edit profile'}
            </button>
          ) : isAuthenticated && !currentUser ? (
            <button className="profile-primary-button" type="button" disabled>
              {currentUserError ? 'Account unavailable' : 'Loading account…'}
            </button>
          ) : isAuthenticated ? (
            followStateStatus === 'error' ? (
              <button
                className="profile-primary-button"
                type="button"
                onClick={() => setFollowStateRetry((count) => count + 1)}
              >
                Retry follow status
              </button>
            ) : (
              <button
                className={`profile-primary-button ${isFollowing ? 'is-following' : ''}`}
                type="button"
                onClick={toggleFollow}
                disabled={isUpdatingFollow || followStateStatus !== 'ready'}
                aria-pressed={isFollowing}
              >
                {isUpdatingFollow
                  ? 'Updating…'
                  : followStateStatus !== 'ready'
                    ? 'Checking…'
                    : isFollowing ? 'Unfollow' : 'Follow'}
              </button>
            )
          ) : (
            <a
              className="profile-primary-button"
              href={`/login?next=${encodeURIComponent(`/users/${username}`)}`}
            >
              Sign in to follow
            </a>
          )}
        </div>
        {profile.bio && <p className="profile-bio">{profile.bio}</p>}
      </header>

      {followStatus && <p className="profile-feedback" role="status">{followStatus}</p>}
      {followError && <p className="profile-feedback profile-error" role="alert">{followError}</p>}
      {currentUserError && isAuthenticated && (
        <p className="profile-feedback profile-error" role="alert">
          Could not verify your account: {currentUserError}
        </p>
      )}

      {isEditing && isOwnProfile && (
        <form className="profile-edit-form" onSubmit={saveProfile}>
          <h2>Edit profile</h2>
          <label>
            Name
            <input name="name" defaultValue={profile.name || ''} maxLength={100} required />
          </label>
          <label>
            Bio
            <textarea name="bio" defaultValue={profile.bio || ''} rows={3} maxLength={500} />
          </label>
          <label>
            Profile image URL
            <input name="profileImage" type="url" defaultValue={profile.profileImage || ''} />
          </label>
          {editError && <p className="profile-feedback profile-error" role="alert">{editError}</p>}
          <button className="profile-primary-button" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      )}

      {activeList && (
        <section className="profile-list-panel" aria-live="polite">
          <div className="profile-list-heading">
            <h2>{activeList === 'followers' ? 'Followers' : 'Following'}</h2>
            <button type="button" onClick={() => setActiveList('')}>Close</button>
          </div>
          {listStatus === 'loading' ? (
            <p className="profile-list-message">Loading {activeList}…</p>
          ) : listStatus === 'error' ? (
            <div className="profile-list-message profile-error" role="alert">
              <p>{listError}</p>
              <button type="button" onClick={() => loadList(activeList)}>Try again</button>
            </div>
          ) : listUsers.length === 0 ? (
            <p className="profile-list-message">No {activeList} yet.</p>
          ) : (
            <div className="profile-people-list">
              {listUsers.map((user) => (
                <button
                  className="profile-person"
                  type="button"
                  key={user._id || user.username}
                  onClick={() => onNavigateProfile(user.username)}
                >
                  <ProfileAvatar user={user} size="small" />
                  <span><strong>{user.name}</strong><small>@{user.username}</small></span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="profile-posts" aria-labelledby="profile-posts-title">
        <div className="profile-posts-heading">
          <h2 id="profile-posts-title">Published stories</h2>
          <span>{profile.posts.length}</span>
        </div>
        {profile.posts.length === 0 ? (
          <div className="empty-state profile-empty">
            <h2>No published stories yet</h2>
            <p>{isOwnProfile ? 'Your published posts will appear here.' : 'This author has not published any stories yet.'}</p>
          </div>
        ) : (
          <div className="profile-post-list">
            {profile.posts.map((post) => {
              const date = post.createdAt ? new Date(post.createdAt) : null
              const formattedDate = date && !Number.isNaN(date.getTime())
                ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                : ''
              const tags = Array.isArray(post.tags) ? post.tags.filter((tag) => typeof tag === 'string') : []

              return (
                <article className="profile-post" key={post._id || post.slug}>
                  {post.coverImage && <img className="profile-post-cover" src={post.coverImage} alt="" />}
                  <div className="profile-post-copy">
                    {formattedDate && <time dateTime={post.createdAt}>{formattedDate}</time>}
                    <a
                      href={`/posts/${encodeURIComponent(post.slug)}`}
                      onClick={(event) => {
                        if (
                          event.button !== 0 ||
                          event.metaKey ||
                          event.ctrlKey ||
                          event.shiftKey ||
                          event.altKey
                        ) return
                        event.preventDefault()
                        onOpenPost(post.slug)
                      }}
                    >
                      {post.title || 'Untitled story'}
                    </a>
                    {tags.length > 0 && (
                      <div className="post-tags">{tags.map((tag, index) => <span key={`${tag}-${index}`}>#{tag}</span>)}</div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}

export default ProfilePage
