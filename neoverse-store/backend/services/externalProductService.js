const Product = require('../models/Product');
const Category = require('../models/Category');
const { categories, products } = require('../data/catalog');

const syncProductsAndCategories = async () => {
  console.log('Syncing curated NeoVerse catalog...');

  await Category.deleteMany({});
  await Category.insertMany(categories);
  console.log(`Synced ${categories.length} catalog categories`);

  await Product.deleteMany({});
  await Product.insertMany(products);
  console.log(`Synced ${products.length} catalog products`);

  return { categories: categories.length, products: products.length };
};

module.exports = { syncProductsAndCategories };
