const Product = require('../models/Product');
const { AppError } = require('../middleware/errorHandler');
const redisService = require('../services/redisService');
const kafkaService = require('../services/kafkaService');
const { CACHE, TTL, TOPICS, EVENT_TYPES } = {
  CACHE: redisService.CACHE,
  TTL: redisService.TTL,
  TOPICS: kafkaService.TOPICS,
  EVENT_TYPES: kafkaService.EVENT_TYPES,
};

const getProducts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 12,
      keyword,
      category,
      brand,
      minPrice,
      maxPrice,
      rating,
      inStock,
      arCompatible,
      vrCompatible,
      sort,
    } = req.query;

    const query = {};

    if (keyword) {
      query.$text = { $search: keyword };
    }

    if (category) {
      query.category = category;
    }

    if (brand) {
      query.brand = brand;
    }

    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    if (rating) {
      query.rating = { $gte: Number(rating) };
    }

    if (inStock === 'true') {
      query.stock = { $gt: 0 };
    }

    if (arCompatible === 'true') {
      query.isARSupported = true;
    }

    if (vrCompatible === 'true') {
      query.isVRSupported = true;
    }

    let sortOption = { createdAt: -1 };
    if (sort) {
      switch (sort) {
        case 'price_asc':
          sortOption = { price: 1 };
          break;
        case 'price_desc':
          sortOption = { price: -1 };
          break;
        case 'rating':
          sortOption = { rating: -1 };
          break;
        case 'newest':
          sortOption = { createdAt: -1 };
          break;
        case 'name':
          sortOption = { name: 1 };
          break;
        case 'popular':
          sortOption = { numReviews: -1, rating: -1 };
          break;
        case 'discount':
          sortOption = { discount: -1 };
          break;
        default:
          sortOption = { createdAt: -1 };
      }
    }

    const parsedPage = Number.parseInt(page, 10);
    const parsedLimit = Number.parseInt(limit, 10);
    const pageNum = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
    const limitNum = Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, parsedLimit)) : 12;
    const skip = (pageNum - 1) * limitNum;

    // Add a stable tie-breaker so items do not move between pages when
    // multiple products share the same primary sort value.
    const stableSort = { ...sortOption, _id: 1 };

    const cacheKey = CACHE.productList(pageNum, limitNum, category || 'all', brand || 'all', keyword || 'all', sort || 'all');

    const cached = await redisService.get(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        data: cached.data,
        pagination: cached.pagination,
        cached: true,
      });
    }

    const [products, total] = await Promise.all([
      Product.find(query)
        .select('-__v')
        .sort(stableSort)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Product.countDocuments(query),
    ]);

    const response = {
      success: true,
      data: products,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    };

    await redisService.set(cacheKey, response, TTL.productList);

    res.json(response);
  } catch (error) {
    next(error);
  }
};

const getProductBySlug = async (req, res, next) => {
  try {
    const cacheKey = CACHE.product(req.params.slug);

    const cached = await redisService.get(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        data: cached,
        cached: true,
      });
    }

    const product = await Product.findOne({ slug: req.params.slug });

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    await redisService.set(cacheKey, product, TTL.productDetail);

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

const getFeaturedProducts = async (req, res, next) => {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 8;
    const cacheKey = CACHE.featured(limit);

    const cached = await redisService.get(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        data: cached,
        cached: true,
      });
    }

    const products = await Product.find({ featured: true })
      .select('-__v')
      .sort({ rating: -1 })
      .limit(limit)
      .lean();

    await redisService.set(cacheKey, products, TTL.featured);

    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

const getTopRatedProducts = async (req, res, next) => {
  try {
    const cacheKey = CACHE.search('top-rated');

    const cached = await redisService.get(cacheKey);
    if (cached) {
      return res.json({
        success: true,
        data: cached,
        cached: true,
      });
    }

    const products = await Product.find({ rating: { $gte: 4 } })
      .select('-__v')
      .sort({ rating: -1 })
      .limit(8)
      .lean();

    await redisService.set(cacheKey, products, TTL.search);

    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const product = await Product.create(req.body);

    await redisService.invalidatePattern('products:*');
    await redisService.invalidatePattern('featured:*');
    await redisService.invalidatePattern('search:*');
    await redisService.del(CACHE.categories());

    await kafkaService.publishEvent(
      TOPICS.PRODUCT_EVENTS,
      String(product._id),
      { slug: product.slug, name: product.name, action: 'created' },
      { event: EVENT_TYPES.PRODUCT_CREATED }
    );

    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const existing = await Product.findById(req.params.id).lean();
    const updates = req.body;

    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    await redisService.del(CACHE.product(existing?.slug));
    await redisService.del(CACHE.product(product.slug));
    await redisService.invalidatePattern('products:*');
    await redisService.invalidatePattern('featured:*');
    await redisService.invalidatePattern('search:*');
    await redisService.del(CACHE.categories());

    if (updates.modelUrl || updates.modelUsdzUrl) {
      await kafkaService.publishEvent(
        TOPICS.ASSET_EVENTS,
        String(product._id),
        { slug: product.slug, modelUrl: product.modelUrl, modelUsdzUrl: product.modelUsdzUrl },
        { event: EVENT_TYPES.PRODUCT_MODEL_UPDATED }
      );
    }

    await kafkaService.publishEvent(
      TOPICS.PRODUCT_EVENTS,
      String(product._id),
      { slug: product.slug, name: product.name, action: 'updated', changedFields: Object.keys(updates) },
      { event: EVENT_TYPES.PRODUCT_UPDATED }
    );

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return next(new AppError('Product not found', 404));
    }

    await redisService.del(CACHE.product(product.slug));
    await redisService.invalidatePattern('products:*');
    await redisService.invalidatePattern('featured:*');
    await redisService.invalidatePattern('search:*');
    await redisService.del(CACHE.categories());

    await kafkaService.publishEvent(
      TOPICS.PRODUCT_EVENTS,
      String(product._id),
      { slug: product.slug, name: product.name, action: 'deleted' },
      { event: EVENT_TYPES.PRODUCT_DELETED }
    );

    res.json({
      success: true,
      message: 'Product removed',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductBySlug,
  getFeaturedProducts,
  getTopRatedProducts,
  createProduct,
  updateProduct,
  deleteProduct,
};
