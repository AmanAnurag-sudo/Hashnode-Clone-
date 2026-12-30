const Post = require('../models/Post');
const Tag = require('../models/Tag');
const Like = require('../models/Like');
const Bookmark = require('../models/Bookmark');
const { getPublicPosts, isValidPostSort } = require('../utils/publicPosts');

const isValidPostStatus = (status) =>
  status === 'draft' || status === 'published';

const createPostSlug = (title) =>
  title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'post';

const isValidPostSlug = (slug) =>
  typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

const isValidTagList = (tags) =>
  Array.isArray(tags) &&
  tags.every((tag) => typeof tag === 'string' && tag.trim().length > 0);

const getUniqueTagNames = (tags) => {
  const uniqueTagNames = new Map();

  tags.forEach((tag) => {
    const displayName = tag.trim();
    const normalizedName = displayName.toLowerCase();

    if (!uniqueTagNames.has(normalizedName)) {
      uniqueTagNames.set(normalizedName, displayName);
    }
  });

  return [...uniqueTagNames.entries()].map(([name, displayName]) => ({
    name,
    displayName
  }));
};

const findOrCreateTag = async (name) => {
  let tag = await Tag.findOne({ name });

  if (tag) {
    return tag;
  }

  const baseSlug = name
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tag';
  let slug = baseSlug;
  let suffix = 0;

  while (true) {
    const existingSlug = await Tag.findOne({ slug });

    if (existingSlug) {
      if (existingSlug.name === name) {
        return existingSlug;
      }

      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
      continue;
    }

    tag = new Tag({ name, slug });

    try {
      return await tag.save();
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }

      tag = await Tag.findOne({ name });

      if (tag) {
        return tag;
      }

      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }
  }
};

const resolvePostTags = async (tags) => {
  const uniqueTagNames = getUniqueTagNames(tags);
  const tagDocuments = [];

  for (const { name } of uniqueTagNames) {
    tagDocuments.push(await findOrCreateTag(name));
  }

  return {
    names: uniqueTagNames.map(({ displayName }) => displayName),
    references: tagDocuments.map((tag) => tag._id)
  };
};

const serializePost = (post) => {
  const postObject = post.toObject();
  delete postObject.tagRefs;
  return postObject;
};

const createPost = async (req, res) => {
  try {
    const {
      title,
      content,
      coverImage,
      tags = [],
      status = 'draft'
    } = req.body || {};

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      typeof content !== 'string' ||
      !content.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Title and content are required'
      });
    }

    if (!isValidPostStatus(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either draft or published'
      });
    }

    if (!isValidTagList(tags)) {
      return res.status(400).json({
        success: false,
        message: 'Tags must be an array of non-empty strings'
      });
    }

    const resolvedTags = await resolvePostTags(tags);
    const baseSlug = createPostSlug(title);
    let slug = baseSlug;
    let suffix = 0;
    let post;

    while (true) {
      if (await Post.exists({ slug })) {
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
        continue;
      }

      post = new Post({
        title: title.trim(),
        slug,
        content,
        coverImage,
        tags: resolvedTags.names,
        tagRefs: resolvedTags.references,
        author: req.user._id,
        status,
        isPublished: status === 'published'
      });

      try {
        await post.save();
        break;
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }

        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }
    }

    return res.status(201).json({
      success: true,
      post: serializePost(post)
    });
  } catch (error) {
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
  }
};

const getPosts = async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'latest';
    const requestedPage = Number.parseInt(req.query.page, 10);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;
    const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 50)
      : 10;
    if (!isValidPostSort(sort)) {
      return res.status(400).json({
        success: false,
        message: 'Sort must be latest, oldest, or popular'
      });
    }

    const { posts, hasMore } = await getPublicPosts({
      filter: {
        ...Post.publishedFilter(),
        ...(escapedSearch
          ? { title: { $regex: escapedSearch, $options: 'i' } }
          : {})
      },
      sort,
      page,
      limit
    });

    return res.status(200).json({
      success: true,
      page,
      hasMore,
      posts
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Search published posts by title
const searchPosts = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || !q.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a search keyword'
      });
    }

    const posts = await Post.find({
      title: { $regex: q.trim(), $options: 'i' },
      ...Post.publishedFilter()
    })
      .populate('author', 'name username profileImage')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: posts.length,
      posts
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getMyInteractions = async (req, res) => {
  try {
    const [likedPostIds, bookmarkedPostIds] = await Promise.all([
      Like.distinct('post', { user: req.user._id }),
      Bookmark.distinct('post', { user: req.user._id })
    ]);

    return res.status(200).json({
      success: true,
      likedPostIds: likedPostIds.map((id) => id.toString()),
      bookmarkedPostIds: bookmarkedPostIds.map((id) => id.toString())
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getMyBookmarks = async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'post',
        match: Post.publishedFilter(),
        populate: { path: 'author', select: 'name username profileImage' }
      });
    const posts = bookmarks.map(({ post }) => post).filter(Boolean);
    const likeCounts = await Like.aggregate([
      { $match: { post: { $in: posts.map((post) => post._id) } } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]);
    const countsByPostId = new Map(
      likeCounts.map(({ _id, count }) => [_id.toString(), count])
    );

    return res.status(200).json({
      success: true,
      posts: posts.map((post) => ({
        ...serializePost(post),
        likes: countsByPostId.get(post._id.toString()) || 0
      }))
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const updatePostInteraction = async (req, res, Model, interaction) => {
  try {
    const post = await Post.findOne({
      _id: req.params.id,
      ...Post.publishedFilter()
    }).select('_id');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Published post not found'
      });
    }

    const filter = { user: req.user._id, post: post._id };
    const isActive = req.method === 'POST';

    if (isActive) {
      try {
        await Model.create(filter);
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    } else {
      await Model.deleteOne(filter);
    }

    const response = {
      success: true,
      [interaction]: isActive
    };
    if (interaction === 'liked') {
      response.count = await Like.countDocuments({ post: post._id });
    }

    return res.status(200).json(response);
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid post ID'
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const likePost = (req, res) =>
  updatePostInteraction(req, res, Like, 'liked');

const unlikePost = (req, res) =>
  updatePostInteraction(req, res, Like, 'liked');

const bookmarkPost = (req, res) =>
  updatePostInteraction(req, res, Bookmark, 'bookmarked');

const unbookmarkPost = (req, res) =>
  updatePostInteraction(req, res, Bookmark, 'bookmarked');

const getPostBySlug = async (req, res) => {
  try {
    const post = await Post.findOne({
      slug: req.params.slug,
      ...Post.publishedFilter()
    }).populate('author', 'name username profileImage');

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    return res.status(200).json({
      success: true,
      post: serializePost(post)
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getMyPosts = async (req, res) => {
  try {
    const posts = await Post.find({ author: req.user._id }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      posts: posts.map(serializePost)
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const updatePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this post'
      });
    }

    const updates = req.body || {};
    const hasUpdate = (field) => Object.prototype.hasOwnProperty.call(updates, field);

    if (
      (hasUpdate('title') &&
        (typeof updates.title !== 'string' || !updates.title.trim())) ||
      (hasUpdate('content') &&
        (typeof updates.content !== 'string' || !updates.content.trim()))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Title and content must be non-empty strings'
      });
    }

    if (hasUpdate('tags') && !isValidTagList(updates.tags)) {
      return res.status(400).json({
        success: false,
        message: 'Tags must be an array of non-empty strings'
      });
    }

    if (hasUpdate('status') && !isValidPostStatus(updates.status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either draft or published'
      });
    }

    if (hasUpdate('isPublished') && typeof updates.isPublished !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isPublished must be a boolean'
      });
    }

    if (
      hasUpdate('status') &&
      hasUpdate('isPublished') &&
      updates.isPublished !== (updates.status === 'published')
    ) {
      return res.status(400).json({
        success: false,
        message: 'Status and isPublished values must be consistent'
      });
    }

    const titleChanged =
      hasUpdate('title') && updates.title.trim() !== post.title;

    if (hasUpdate('title')) {
      post.title = updates.title.trim();
    }

    if (hasUpdate('content')) {
      post.content = updates.content;
    }

    if (hasUpdate('coverImage')) {
      post.coverImage = updates.coverImage;
    }

    if (hasUpdate('status') || hasUpdate('isPublished')) {
      post.status = hasUpdate('status')
        ? updates.status
        : updates.isPublished ? 'published' : 'draft';
      post.isPublished = post.status === 'published';
    }

    const resolvedTags = await resolvePostTags(
      hasUpdate('tags') ? updates.tags : post.tags
    );
    post.tags = resolvedTags.names;
    post.tagRefs = resolvedTags.references;

    if (titleChanged || !isValidPostSlug(post.slug)) {
      const baseSlug = createPostSlug(post.title);
      let suffix = 0;

      while (true) {
        const slug = suffix === 0 ? baseSlug : `${baseSlug}-${suffix}`;
        const existingPost = await Post.exists({
          slug,
          _id: { $ne: post._id }
        });

        if (existingPost) {
          suffix += 1;
          continue;
        }

        post.slug = slug;

        try {
          await post.save();
          break;
        } catch (error) {
          if (error.code !== 11000) {
            throw error;
          }

          suffix += 1;
        }
      }
    } else {
      await post.save();
    }

    return res.status(200).json({
      success: true,
      post: serializePost(post)
    });
  } catch (error) {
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
  }
};

const deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this post'
      });
    }

    await post.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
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
};
