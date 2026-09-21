const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');

const SHIPPING_THRESHOLD = 100;
const SHIPPING_PRICE = 9.99;
const TAX_RATE = 0.08;


let stripeInstance = null;

const getStripe = () => {
  if (!stripeInstance) {
    const Stripe = require('stripe');
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new AppError('Stripe is not configured. Set STRIPE_SECRET_KEY in environment variables.', 500);
    }
    stripeInstance = Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeInstance;
};

const createCheckoutSession = async (req, res, next) => {
  try {
    const { items, shippingAddress } = req.body;
    console.log(`[Stripe] createCheckoutSession: ${req.user?.email}, items=${items?.length || 0}`);

    if (!items || items.length === 0) {
      return next(new AppError('No items in cart', 400));
    }

    const requestedItems = new Map();
    for (const item of items) {
      const productId = String(item.product || '');
      const quantity = Number(item.quantity);
      if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
        return next(new AppError('Each order item requires a valid product and quantity', 400));
      }
      requestedItems.set(productId, (requestedItems.get(productId) || 0) + quantity);
    }

    const products = await Product.find({ _id: { $in: [...requestedItems.keys()] } });
    const productById = new Map(products.map((product) => [product._id.toString(), product]));
    const quote = { subtotal: 0, shipping: 0, tax: 0, total: 0, items: [] };

    for (const [productId, quantity] of requestedItems) {
      const product = productById.get(productId);
      if (!product) return next(new AppError(`Product not found: ${productId}`, 404));
      if (product.stock < quantity) return next(new AppError(`Insufficient stock for ${product.name}`, 409));

      const unitPrice = Number((product.price - (product.price * product.discount) / 100).toFixed(2));
      const lineTotal = Number((unitPrice * quantity).toFixed(2));
      quote.subtotal += lineTotal;
      quote.items.push({ product, quantity, unitPrice, lineTotal });
    }

    quote.subtotal = Number(quote.subtotal.toFixed(2));
    quote.shipping = quote.subtotal >= SHIPPING_THRESHOLD ? 0 : SHIPPING_PRICE;
    quote.tax = Number((quote.subtotal * TAX_RATE).toFixed(2));
    quote.total = Number((quote.subtotal + quote.shipping + quote.tax).toFixed(2));

    const lineItems = quote.items.map(({ product, quantity, unitPrice }) => {
      const validImages = (product.images || []).filter(img => typeof img === 'string' && (img.startsWith('http://') || img.startsWith('https://')));
      return {
        price_data: {
          currency: 'usd',
          product_data: {
            name: product.name,
            images: validImages.length > 0 ? [validImages[0]] : undefined,
            description: product.description?.substring(0, 200),
            metadata: { productId: product._id.toString() },
          },
          unit_amount: Math.round(unitPrice * 100),
        },
        quantity,
      };
    });

    const taxAmount = Math.round(quote.tax * 100);
    if (taxAmount > 0) {
      lineItems.push({
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Estimated Tax (${Math.round(TAX_RATE * 100)}%)`,
            metadata: { kind: 'tax' },
          },
          unit_amount: taxAmount,
        },
        quantity: 1,
      });
    }

    const itemsPrice = quote.subtotal;
    const shippingPrice = quote.shipping;
    const taxPrice = quote.tax;

    const session = await getStripe().checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: lineItems,
      customer_email: req.user.email,
      shipping_address_collection: {
        allowed_countries: ['US', 'CA', 'GB', 'DE', 'FR', 'AU', 'IN', 'JP', 'SG', 'AE'],
      },
      shipping_options: [
        {
          shipping_rate_data: {
            type: 'fixed_amount',
            fixed_amount: { amount: Math.round(shippingPrice * 100), currency: 'usd' },
            display_name: shippingPrice === 0 ? 'Free Shipping' : 'Standard Shipping',
            delivery_estimate: {
              minimum: { unit: 'business_day', value: 5 },
              maximum: { unit: 'business_day', value: 10 },
            },
          },
        },
      ],
      metadata: {
        userId: req.user._id.toString(),
        shippingAddress: JSON.stringify(shippingAddress || {}),
        itemsPrice: itemsPrice.toString(),
        shippingPrice: shippingPrice.toString(),
        taxPrice: taxPrice.toString(),
        quoteTotal: quote.total.toString(),
      },
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/checkout?canceled=true`,
    });

    res.json({
      success: true,
      data: {
        url: session.url,
        sessionId: session.id,
      },
    });
  } catch (error) {
    console.error(`[Stripe] createCheckoutSession error:`, error.type || '', error.message || error, error.raw?.message || '', error.statusCode ? `status=${error.statusCode}` : '');
    next(error);
  }
};

const resolveShippingAddress = (session, metadata) => {
  const fromStripe = {
    fullName: session.customer_details?.name || '',
    phone: session.customer_details?.phone || '',
    street: session.shipping_details?.address?.line1 || '',
    city: session.shipping_details?.address?.city || '',
    state: session.shipping_details?.address?.state || '',
    zip: session.shipping_details?.address?.postal_code || '',
    country: session.shipping_details?.address?.country || '',
  };

  const raw = metadata?.shippingAddress;
  if (!raw || raw === '{}') return fromStripe;

  try {
    const parsed = JSON.parse(raw);
    const merged = { ...fromStripe };
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.trim()) merged[key] = value.trim();
    }
    return merged;
  } catch {
    return fromStripe;
  }
};

const resolveOrderItems = async (session) => {
  const lineItems = await getStripe().checkout.sessions.listLineItems(session.id, {
    expand: ['data.price.product'],
  });

  const items = [];

  for (const lineItem of lineItems.data) {
    const price = lineItem.price;
    if (price?.product?.metadata?.kind === 'tax') continue;

    const quantity = lineItem.quantity || 1;
    const productId = price?.product?.metadata?.productId;
    let product = null;

    if (productId && mongoose.isValidObjectId(productId)) {
      product = await Product.findById(productId).select('_id');
    }

    if (!product) {
      const name = price?.product?.name || lineItem.description;
      if (name) product = await Product.findOne({ name }).select('_id');
    }

    if (!product) {
      throw new Error(`line item "${lineItem.description || lineItem.id}" does not map to a product`);
    }

    items.push({
      product: product._id,
      quantity,
      price: Number((((lineItem.amount_total || 0) / 100) / quantity).toFixed(2)),
    });
  }

  if (items.length === 0) {
    throw new Error('session resolved to zero order items');
  }

  return items;
};

const createOrderFromSession = async (session) => {
  const existingOrder = await Order.findOne({ stripeSessionId: session.id });
  if (existingOrder) return existingOrder;

  const metadata = session.metadata || {};
  const userId = metadata.userId;

  if (!userId || !mongoose.isValidObjectId(userId)) {
    throw new Error('session metadata is missing a valid userId');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error(`user ${userId} no longer exists`);
  }

  const items = await resolveOrderItems(session);

  return Order.create({
    user: user._id,
    items,
    shippingAddress: resolveShippingAddress(session, metadata),
    paymentMethod: 'stripe',
    itemsPrice: parseFloat(metadata.itemsPrice || '0'),
    shippingPrice: parseFloat(metadata.shippingPrice || '0'),
    taxPrice: parseFloat(metadata.taxPrice || '0'),
    totalPrice: Number((session.amount_total / 100).toFixed(2)),
    isPaid: true,
    paidAt: new Date(),
    status: 'confirmed',
    stripeSessionId: session.id,
  });
};

const handleWebhook = async (req, res) => {
  try {
    getStripe();
  } catch {
    return res.status(500).json({ success: false, message: 'Stripe not configured' });
  }

  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = getStripe().webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err.message);
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;

    try {
      const order = await createOrderFromSession(session);
      console.log(`[Stripe] Order ${order._id} (${order.invoiceNumber}) recorded for session ${session.id}`);
    } catch (error) {
      console.error(`[Stripe] Order creation failed for session ${session.id}:`, error.message);
      return res.status(500).json({ success: false, message: 'Order creation failed' });
    }
  }

  res.json({ received: true });
};

const getSessionStatus = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId) {
      return next(new AppError('Session ID is required', 400));
    }

    const session = await getStripe().checkout.sessions.retrieve(sessionId);

    if (session.payment_status === 'paid') {
      const populate = { path: 'items.product', select: 'name slug images price' };
      let order = await Order.findOne({ stripeSessionId: sessionId }).populate(populate);

      if (!order && session.metadata?.userId === req.user._id.toString()) {
        try {
          const created = await createOrderFromSession(session);
          order = await Order.findById(created._id).populate(populate);
          console.log(`[Stripe] Recovered order ${order._id} (${order.invoiceNumber}) for paid session ${sessionId}`);
        } catch (error) {
          console.error(`[Stripe] Could not recover order for paid session ${sessionId}:`, error.message);
        }
      }

      if (order) {
        return res.json({
          success: true,
          data: {
            status: 'complete',
            paymentStatus: session.payment_status,
            order,
          },
        });
      }
    }

    res.json({
      success: true,
      data: {
        status: session.status,
        paymentStatus: session.payment_status,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCheckoutSession,
  handleWebhook,
  getSessionStatus,
};
