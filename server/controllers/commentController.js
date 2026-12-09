const Comment = require('../models/Comment');
const Post = require('../models/Post');
const createNotification = require('../utils/createNotification');

const findPublishedPost = (postId) =>
  Post.findOne({
    _id: postId,
    ...Post.publishedFilter()
  }).select('_id author');

const getCommentContent = (body) =>
  body && typeof body.content === 'string' ? body.content.trim() : '';

const sendCommentError = (res, error) => {
  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid post or comment ID'
    });
  }

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  return res.status(500).json({
    success: false,
    message: error.message
  });
};

const getCommentsForPost = async (req, res) => {
  try {
    const post = await findPublishedPost(req.params.postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Published post not found'
      });
    }

    const comments = await Comment.find({ post: post._id })
      .populate('author', 'name username profileImage')
      .sort({ createdAt: 1, _id: 1 });

    return res.status(200).json({
      success: true,
      comments
    });
  } catch (error) {
    return sendCommentError(res, error);
  }
};

const createComment = async (req, res) => {
  try {
    const content = getCommentContent(req.body);

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Comment content is required'
      });
    }

    const post = await findPublishedPost(req.params.postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Published post not found'
      });
    }

    const comment = await Comment.create({
      content,
      author: req.user._id,
      post: post._id
    });
    if (!post.author.equals(req.user._id)) {
      await createNotification({
        recipient: post.author,
        actor: req.user._id,
        type: 'new_comment',
        post: post._id,
        comment: comment._id
      }, 'new comment');
    }
    await comment.populate('author', 'name username profileImage');

    return res.status(201).json({
      success: true,
      comment
    });
  } catch (error) {
    return sendCommentError(res, error);
  }
};

const replyToComment = async (req, res) => {
  try {
    const content = getCommentContent(req.body);

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Reply content is required'
      });
    }

    const post = await findPublishedPost(req.params.postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Published post not found'
      });
    }

    const parentComment = await Comment.findOne({
      _id: req.params.commentId,
      post: post._id
    }).select('_id');

    if (!parentComment) {
      return res.status(404).json({
        success: false,
        message: 'Parent comment not found'
      });
    }

    const comment = await Comment.create({
      content,
      author: req.user._id,
      post: post._id,
      parentComment: parentComment._id
    });
    if (!post.author.equals(req.user._id)) {
      await createNotification({
        recipient: post.author,
        actor: req.user._id,
        type: 'new_comment',
        post: post._id,
        comment: comment._id
      }, 'new comment');
    }
    await comment.populate('author', 'name username profileImage');

    return res.status(201).json({
      success: true,
      comment
    });
  } catch (error) {
    return sendCommentError(res, error);
  }
};

const deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findOne({
      _id: req.params.commentId,
      post: req.params.postId
    }).select('_id author post');

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    if (!comment.author.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this comment'
      });
    }

    await Comment.updateMany(
      { post: comment.post, parentComment: comment._id },
      { $set: { parentComment: null } }
    );
    await comment.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Comment deleted successfully'
    });
  } catch (error) {
    return sendCommentError(res, error);
  }
};

module.exports = {
  getCommentsForPost,
  createComment,
  replyToComment,
  deleteComment
};
