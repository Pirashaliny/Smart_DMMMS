import { useState, useEffect, useCallback } from 'react'
import { getPosts, createPost, updatePost, deletePost } from '../firebase/firestore'
import { useCompany } from './useCompany'

export function usePosts() {
  const { company } = useCompany()
  const [posts, setPosts]     = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)

  const fetchPosts = useCallback(async () => {
    if (!company?.id) return
    setLoading(true)
    setError(null)
    try {
      const snap = await getPosts(company.id)
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [company?.id])

  useEffect(() => { fetchPosts() }, [fetchPosts])

  const addPost = async (data) => {
    const ref = await createPost({ ...data, companyId: company.id })
    await fetchPosts()
    return ref.id
  }

  const editPost = async (postId, data) => {
    await updatePost(postId, data)
    await fetchPosts()
  }

  const removePost = async (postId) => {
    await deletePost(postId)
    setPosts((prev) => prev.filter((p) => p.id !== postId))
  }

  return { posts, loading, error, fetchPosts, addPost, editPost, removePost }
}
