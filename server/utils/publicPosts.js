const Post = require('../models/Post');
const Like = require('../models/Like');

const isValidPostSort = (sort) =>
  sort === 'latest' || sort === 'oldest' || sort === 'popular';

const getPublicPosts = async ({ filter, sort, page, limit }) => {
  let fetchedPosts;

  if (sort === 'popular') {
    fetchedPosts = await Post.aggregate([
      { $match: filter },
      {
        $lookup: {
          from: Like.collection.name,
          localField: '_id',
          foreignField: 'post',
          as: 'likeRecords'
        }
      },
      { $addFields: { likes: { $size: '$likeRecords' } } },
      { $sort: { likes: -1, createdAt: -1, _id: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit + 1 },
      { $project: { likeRecords: 0 } }
    ]);
    fetchedPosts = await Post.populate(fetchedPosts, {
      path: 'author',
      select: 'name username profileImage'
    });
  } else {
    fetchedPosts = await Post.find(filter)
      .populate('author', 'name username profileImage')
      .sort(sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit + 1);
  }

  const hasMore = fetchedPosts.length > limit;
  const posts = fetchedPosts.slice(0, limit);
  let countsByPostId = new Map();

  if (sort !== 'popular') {
    const likeCounts = await Like.aggregate([
      { $match: { post: { $in: posts.map((post) => post._id) } } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]);
    countsByPostId = new Map(
      likeCounts.map(({ _id, count }) => [_id.toString(), count])
    );
  }

  return {
    hasMore,
    posts: posts.map((post) => {
      const postObject = typeof post.toObject === 'function' ? post.toObject() : { ...post };
      delete postObject.tagRefs;
      return {
        ...postObject,
        likes: sort === 'popular'
          ? post.likes
          : countsByPostId.get(post._id.toString()) || 0
      };
    })
  };
};

module.exports = { getPublicPosts, isValidPostSort };
