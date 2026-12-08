const express = require('express');
const router = express.Router();

const {
  createPost,
  getPosts,
  getMyInteractions,
  getMyBookmarks,
  likePost,
  unlikePost,
  bookmarkPost,
  unbookmarkPost,
  searchPosts,
  getPostBySlug,
  getMyPosts,
  updatePost,
  deletePost
} = require('../controllers/postController');
const {
  getCommentsForPost,
  createComment,
  replyToComment,
  deleteComment
} = require('../controllers/commentController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', getPosts);
router.get('/search', searchPosts);
router.get('/mine/interactions', authMiddleware, getMyInteractions);
router.get('/mine/bookmarks', authMiddleware, getMyBookmarks);
router.get('/mine', authMiddleware, getMyPosts);
router.get('/:postId/comments', getCommentsForPost);
router.post('/:postId/comments', authMiddleware, createComment);
router.post('/:postId/comments/:commentId/replies', authMiddleware, replyToComment);
router.delete('/:postId/comments/:commentId', authMiddleware, deleteComment);
router.post('/:id/like', authMiddleware, likePost);
router.delete('/:id/like', authMiddleware, unlikePost);
router.post('/:id/bookmark', authMiddleware, bookmarkPost);
router.delete('/:id/bookmark', authMiddleware, unbookmarkPost);
router.get('/:slug', getPostBySlug);
router.put('/:id', authMiddleware, updatePost);
router.delete('/:id', authMiddleware, deletePost);
router.post('/', authMiddleware, createPost);

module.exports = router;
