const { Kafka, logLevel } = require('kafkajs');

const KAFKA_BROKERS = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',').map((b) => b.trim());
const KAFKA_CLIENT_ID = process.env.KAFKA_CLIENT_ID || 'neoverse-backend';
const KAFKA_GROUP_ID = process.env.KAFKA_GROUP_ID || 'neoverse-consumers';
const KAFKA_ENABLED = process.env.KAFKA_ENABLED !== 'false';

const TOPICS = {
  PRODUCT_EVENTS: 'neoverse.products',
  ORDER_EVENTS: 'neoverse.orders',
  INVENTORY_EVENTS: 'neoverse.inventory',
  ANALYTICS_EVENTS: 'neoverse.analytics',
  ASSET_EVENTS: 'neoverse.assets',
};

const EVENT_TYPES = {
  PRODUCT_CREATED: 'product.created',
  PRODUCT_UPDATED: 'product.updated',
  PRODUCT_DELETED: 'product.deleted',
  PRODUCT_MODEL_UPDATED: 'product.model.updated',
  PRODUCT_IMAGE_UPDATED: 'product.image.updated',
  ORDER_PLACED: 'order.placed',
  ORDER_CANCELLED: 'order.cancelled',
  INVENTORY_CHANGED: 'inventory.changed',
  ASSET_UPLOADED: 'asset.uploaded',
  ASSET_PROCESSED: 'asset.processed',
};

let kafka = null;
let producer = null;
let consumer = null;
let initialized = false;

function createKafka() {
  return new Kafka({
    clientId: KAFKA_CLIENT_ID,
    brokers: KAFKA_BROKERS,
    logLevel: logLevel.NOTHING,
  });
}

async function initKafka() {
  if (!KAFKA_ENABLED) {
    console.log('[Kafka] Disabled (KAFKA_ENABLED=false)');
    return;
  }
  if (initialized) return { producer, consumer };
  try {
    kafka = createKafka();
    producer = kafka.producer();
    consumer = kafka.consumer({ groupId: KAFKA_GROUP_ID });
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Kafka connect timeout after 5s')), 5000)
    );
    await Promise.race([producer.connect(), timeout]);
    await Promise.race([consumer.connect(), timeout]);
    initialized = true;
    console.log('[Kafka] Connected to', KAFKA_BROKERS.join(', '));
  } catch (err) {
    console.warn('[Kafka] Kafka not available, event streaming disabled:', err.message);
    try { await producer?.disconnect(); } catch {}
    try { await consumer?.disconnect(); } catch {}
    producer = null;
    consumer = null;
    initialized = true;
  }
  return { producer, consumer };
}

async function publishEvent(topic, key, payload, headers = {}) {
  if (!producer) {
    console.warn('[Kafka] Producer not connected, skipping event:', topic, key);
    return false;
  }
  try {
    await producer.send({
      topic,
      messages: [
        {
          key: key?.toString() || undefined,
          value: JSON.stringify(payload),
          headers: {
            timestamp: Date.now().toString(),
            source: 'backend-api',
            ...headers,
          },
        },
      ],
    });
    return true;
  } catch (err) {
    console.error('[Kafka] Failed to publish event:', topic, err.message);
    return false;
  }
}

async function subscribeToTopic(topic, handler) {
  if (!consumer || !initialized) return false;
  try {
    await consumer.subscribe({ topic, fromBeginning: false });
    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const payload = JSON.parse(message.value.toString());
          await handler({ topic, partition, key: message.key?.toString(), payload, headers: message.headers });
        } catch (err) {
          console.error('[Kafka] Handler error for', topic, err.message);
        }
      },
    });
    return true;
  } catch (err) {
    console.error('[Kafka] Failed to subscribe to', topic, err.message);
    return false;
  }
}

async function disconnect() {
  if (producer) await producer.disconnect();
  if (consumer) await consumer.disconnect();
  initialized = false;
  producer = null;
  consumer = null;
}

module.exports = {
  initKafka,
  publishEvent,
  subscribeToTopic,
  disconnect,
  TOPICS,
  EVENT_TYPES,
  isEnabled: () => KAFKA_ENABLED && producer !== null,
};
