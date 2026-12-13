import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { BusinessSettingsModel, CategoryModel, ContactEnquiryModel, ProductModel, ServiceModel } from './models.js';

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  sku: string;
  category: string;
  brand?: string;
  price: number;
  images: string[];
  specifications?: Record<string, string>;
  stockQuantity?: number;
  isAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type Category = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type Enquiry = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  createdAt: string;
};

type Service = {
  id: string;
  name: string;
  description: string;
  price: number | null;
  isActive: boolean;
  category?: 'xerox' | 'color' | 'finishing' | 'thesis';
  image?: string;
  linkUrl?: string;
  rateUnit?: string;
  turnaround?: string;
  formatsSupported?: string;
  paperStock?: string;
  badges?: string[];
  volumeNote?: string;
  isCustomQuote?: boolean;
};

type Database = {
  products: Product[];
  categories: Category[];
  services: Service[];
  settings: Record<string, unknown>;
  enquiries: Enquiry[];
};

const initialDatabase: Database = {
  products: [],
  categories: [],
  services: [
    { id: 'black-and-white-printing', name: 'Black-and-white printing', price: null, description: '', isActive: true },
    { id: 'colour-printing', name: 'Colour printing', price: null, description: '', isActive: true },
    { id: 'xerox', name: 'Xerox and photocopying', price: null, description: '', isActive: true },
    { id: 'lamination', name: 'Lamination', price: null, description: '', isActive: true },
    { id: 'spiral-binding', name: 'Spiral binding', price: null, description: '', isActive: true },
    { id: 'photo-printing', name: 'Photo printing', price: null, description: '', isActive: true },
  ],
  settings: {
    businessName: 'S V COPIERS / XEROX',
    address: 'Shop 10, Siddhivinayak Height, Above Ratnaraj Green, Nana Chiloda, New Shahibaug, Ahmedabad, Gujarat 382330, India.',
    phone: '',
    email: '',
    whatsapp: '',
    openingHours: '08:30 AM',
    closingHours: '8:00 PM',
    operationalDays: 'Monday – Saturday, 8:30 AM – 8:00 PM (Sunday, 8:30 AM – 1:00 PM)',
    landmark: '',
    googleMapsQuery: '',
    socialLinks: {},
  },
  enquiries: [],
};

const configuredDataFile = process.env.DATA_FILE || './data/catalogue.json';
const dataFile = path.resolve(process.cwd(), configuredDataFile);
let database: Database;
let pendingWrite: Promise<void> = Promise.resolve();
// True once the catalogue has been loaded from MongoDB. From then on MongoDB is the only
// store: mongoose's readyState briefly drops to "disconnected" whenever the driver loses
// sight of the Atlas primary (e.g. a Vercel function thawing after being frozen), and
// falling back to the local JSON file in that window fails on Vercel's read-only disk.
// Mongoose buffers operations until the driver reconnects, so we keep using MongoDB.
let usingMongo = false;

function cleanMongoDocuments(documents: object[]): Array<Record<string, unknown>> {
  return documents.map((document) => {
    const value: unknown = JSON.parse(JSON.stringify(document));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('MongoDB returned an invalid catalogue document.');
    }
    const record = value as Record<string, unknown>;
    delete record._id;
    delete record.__v;
    return record;
  });
}

async function loadDatabase(): Promise<void> {
  if (process.env.VERCEL && !process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required when running on Vercel.');
  }
  if (process.env.MONGODB_URI) {
    try {
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      const [products, categories, services, settings, enquiries] = await Promise.all([
        ProductModel.find().exec(),
        CategoryModel.find().exec(),
        ServiceModel.find().exec(),
        BusinessSettingsModel.findOne({ id: 'public' }).exec(),
        ContactEnquiryModel.find().sort({ createdAt: -1 }).exec(),
      ]);
      database = {
        products: cleanMongoDocuments(products) as unknown as Product[],
        categories: cleanMongoDocuments(categories) as unknown as Category[],
        services: cleanMongoDocuments(services) as unknown as Service[],
        settings: settings ? cleanMongoDocuments([settings])[0] : initialDatabase.settings,
        enquiries: cleanMongoDocuments(enquiries) as unknown as Enquiry[],
      };
      usingMongo = true;
      if (!settings) await persistDatabase();
      console.log('Connected to MongoDB.');
      return;
    } catch (error) {
      usingMongo = false;
      await mongoose.disconnect().catch(() => undefined);
      if (process.env.VERCEL) {
        console.error('MongoDB is unavailable on Vercel:', (error as Error).message);
        throw error;
      }
      console.warn('MongoDB is unavailable. Falling back to local JSON data:', (error as Error).message);
    }
  }
  try {
    database = { ...initialDatabase, ...JSON.parse(await readFile(dataFile, 'utf8')) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    database = structuredClone(initialDatabase);
    await persistDatabase();
  }
}

function persistDatabase(): Promise<void> {
  const write = async () => {
    if (usingMongo) {
      const synchronize = async <T extends { id: string }>(model: import('mongoose').Model<T>, items: T[]) => {
        const ids = items.map((item) => item.id);
        await model.deleteMany({ id: { $nin: ids } });
        if (items.length) {
          const operations = items.map((item) => {
            const document = Object.fromEntries(Object.entries(item));
            return { updateOne: { filter: { id: item.id }, update: { $set: document }, upsert: true } };
          }) as Parameters<typeof model.collection.bulkWrite>[0];
          await model.collection.bulkWrite(operations);
        }
      };
      await Promise.all([
        synchronize(ServiceModel, database.services),
        synchronize(ContactEnquiryModel, database.enquiries),
        BusinessSettingsModel.findOneAndUpdate(
          { id: 'public' },
          { $set: { ...database.settings, id: 'public' } },
          { upsert: true, new: true },
        ),
      ]);
      return;
    }
    await mkdir(path.dirname(dataFile), { recursive: true });
    const temporaryFile = `${dataFile}.${process.pid}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(database, null, 2), 'utf8');
    await rename(temporaryFile, dataFile);
  };
  pendingWrite = pendingWrite.then(write, write);
  return pendingWrite;
}

async function upsertCatalogueDocument<T extends { id: string }>(
  model: import('mongoose').Model<T>,
  item: T,
): Promise<void> {
  const document = Object.fromEntries(Object.entries(item));
  const operations = [{
    updateOne: {
      filter: { id: item.id },
      update: { $set: document },
      upsert: true,
    },
  }] as Parameters<typeof model.collection.bulkWrite>[0];
  await model.collection.bulkWrite(operations);
}

async function deleteCatalogueDocument<T extends { id: string }>(
  model: import('mongoose').Model<T>,
  id: string,
): Promise<void> {
  await model.collection.deleteOne({ id });
}

async function refreshCatalogueFromMongo(): Promise<void> {
  if (!usingMongo) return;
  // On Vercel every serverless instance keeps its own in-memory copy of the data, so
  // re-read everything that admins can change. Otherwise an instance started before a
  // save keeps serving (and later re-persisting) the old values after a page reload.
  const [products, categories, services, settings, enquiries] = await Promise.all([
    ProductModel.find().exec(),
    CategoryModel.find().exec(),
    ServiceModel.find().exec(),
    BusinessSettingsModel.findOne({ id: 'public' }).exec(),
    ContactEnquiryModel.find().sort({ createdAt: -1 }).exec(),
  ]);
  database.products = cleanMongoDocuments(products) as unknown as Product[];
  database.categories = cleanMongoDocuments(categories) as unknown as Category[];
  database.services = cleanMongoDocuments(services) as unknown as Service[];
  if (settings) database.settings = cleanMongoDocuments([settings])[0];
  database.enquiries = cleanMongoDocuments(enquiries) as unknown as Enquiry[];
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

let databaseInitialization: Promise<void> | null = null;
if (process.env.VERCEL) {
  app.use((_request, _response, next) => {
    if (!databaseInitialization) {
      databaseInitialization = Promise.resolve().then(() => {
        if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_TOKEN_SECRET) {
          throw new Error('ADMIN_PASSWORD and ADMIN_TOKEN_SECRET are required when running on Vercel.');
        }
        return loadDatabase();
      }).catch((error: unknown) => {
        databaseInitialization = null;
        throw error;
      });
    }
    databaseInitialization.then(() => next()).catch(next);
  });
}

app.use((_request, _response, next) => {
  refreshCatalogueFromMongo().then(() => next()).catch(next);
});

const requestWindows = new Map<string, { count: number; resetAt: number }>();
function rateLimit(limit: number, windowMs: number) {
  return (request: Request, response: Response, next: NextFunction) => {
    const key = `${request.path}:${request.ip}`;
    const now = Date.now();
    let window = requestWindows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + windowMs };
      requestWindows.set(key, window);
    }
    window.count += 1;
    if (window.count > limit) {
      response.status(429).json({ error: 'Too many requests. Please try again later.' });
      return;
    }
    next();
  };
}

const adminUsername = process.env.ADMIN_USERNAME || 'admin';
const generatedPassword = !process.env.ADMIN_PASSWORD;
const adminPassword = process.env.ADMIN_PASSWORD || randomBytes(12).toString('base64url');
const tokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(32).toString('hex');
const passwordSalt = randomBytes(16);
const passwordHash = scryptSync(adminPassword, passwordSalt, 64);

function issueToken(): string {
  const payload = Buffer.from(JSON.stringify({ sub: adminUsername, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const signature = createHmac('sha256', tokenSecret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function requireAdmin(request: Request, response: Response, next: NextFunction): void {
  const token = request.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    response.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const [payload, signature] = token.split('.');
  if (!payload || !signature) {
    response.status(401).json({ error: 'Invalid admin token.' });
    return;
  }
  const expected = createHmac('sha256', tokenSecret).update(payload).digest();
  let supplied: Buffer;
  try {
    supplied = Buffer.from(signature, 'base64url');
  } catch {
    response.status(401).json({ error: 'Invalid admin token.' });
    return;
  }
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    response.status(401).json({ error: 'Invalid admin token.' });
    return;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: string; exp?: number };
    if (decoded.sub !== adminUsername || !decoded.exp || decoded.exp <= Date.now()) {
      response.status(401).json({ error: 'Admin token has expired.' });
      return;
    }
  } catch {
    response.status(401).json({ error: 'Invalid admin token.' });
    return;
  }
  next();
}

function slugify(value: string): string {
  return value.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function validText(value: unknown, max = 2000): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
}

function validPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validOptionalUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2000) return false;
  if (value === '') return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function serviceChangesFrom(body: Record<string, unknown>): Partial<Omit<Service, 'id'>> | null {
  const changes: Partial<Omit<Service, 'id'>> = {};
  if (body.name !== undefined) {
    if (!validText(body.name, 160)) return null;
    changes.name = body.name.trim();
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.length > 2000) return null;
    changes.description = body.description.trim();
  }
  if (body.price !== undefined) {
    if (body.price !== null && !validPrice(body.price)) return null;
    changes.price = body.price;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') return null;
    changes.isActive = body.isActive;
  }
  if (body.category !== undefined) {
    if (!['xerox', 'color', 'finishing', 'thesis'].includes(body.category as string)) return null;
    changes.category = body.category as Service['category'];
  }
  for (const field of ['image', 'linkUrl'] as const) {
    if (body[field] !== undefined) {
      if (!validOptionalUrl(body[field])) return null;
      changes[field] = body[field];
    }
  }
  for (const field of ['rateUnit', 'turnaround', 'formatsSupported', 'paperStock', 'volumeNote'] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string' || body[field].length > 500) return null;
      changes[field] = body[field].trim();
    }
  }
  if (body.badges !== undefined) {
    if (!Array.isArray(body.badges) || body.badges.length > 20 ||
        !body.badges.every((badge) => typeof badge === 'string' && badge.trim().length <= 80)) return null;
    changes.badges = body.badges.map((badge: string) => badge.trim()).filter(Boolean);
  }
  if (body.isCustomQuote !== undefined) {
    if (typeof body.isCustomQuote !== 'boolean') return null;
    changes.isCustomQuote = body.isCustomQuote;
  }
  return Object.keys(changes).length ? changes : null;
}

function queryValues(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => typeof item === 'string'
    ? item.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean)
    : []);
}

function validQueryList(value: unknown, maxLength: number): boolean {
  if (value === undefined) return true;
  const values = Array.isArray(value) ? value : [value];
  return values.length <= 50 && values.every((item) => typeof item === 'string' && item.length <= maxLength);
}

function categoryMatches(productCategory: string, selectedCategory: string): boolean {
  if (productCategory === selectedCategory) return true;
  const aliases: Record<string, string[]> = {
    'pens & pencils': ['pens'],
    pens: ['pens & pencils'],
    'notebooks & registers': ['notebooks'],
    notebooks: ['notebooks & registers'],
    'school & college essentials': ['school', 'school stationery'],
    school: ['school & college essentials'],
    'school stationery': ['school & college essentials'],
    'office stationery': ['office supplies'],
    'office supplies': ['office stationery'],
    'paper products': ['copier paper'],
    'copier paper': ['paper products'],
    'art & craft supplies': ['art & craft'],
    'art & craft': ['art & craft supplies'],
  };
  return (aliases[selectedCategory] || []).includes(productCategory);
}

function productStockStatus(product: Product): string {
  const specifications = product.specifications;
  const configuredStatus = specifications && typeof specifications === 'object'
    ? (specifications as Record<string, unknown>).stockStatus
    : undefined;
  if (configuredStatus === 'In Stock at Shop' || configuredStatus === 'Available on Request' ||
      configuredStatus === 'Low Stock' || configuredStatus === 'Out of Stock') return configuredStatus;
  if (product.stockQuantity === undefined) return 'Available on Request';
  if (product.stockQuantity === 0) return 'Out of Stock';
  return product.stockQuantity < 10 ? 'Low Stock' : 'In Stock at Shop';
}

function productFrom(body: Record<string, unknown>, existing?: Product): Product | null {
  if (!validText(body.name, 160) || !validText(body.category, 120) || !validPrice(body.price)) return null;
  const now = new Date().toISOString();
  const name = body.name.trim();
  const slug = validText(body.slug, 180) ? slugify(body.slug) : slugify(name);
  if (!slug) return null;
  const images = Array.isArray(body.images) && body.images.every((item) => typeof item === 'string')
    ? body.images.slice(0, 10)
    : typeof body.image === 'string' && body.image ? [body.image] : [];
  const specifications = body.specifications && typeof body.specifications === 'object' && !Array.isArray(body.specifications)
    ? body.specifications as Record<string, string>
    : {};
  return {
    id: existing?.id || randomBytes(12).toString('hex'),
    name,
    slug,
    description: typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : '',
    sku: typeof body.sku === 'string' ? body.sku.trim().slice(0, 80) : '',
    category: body.category.trim(),
    brand: typeof body.brand === 'string' ? body.brand.trim().slice(0, 120) : '',
    price: body.price,
    images,
    specifications,
    stockQuantity: Number.isInteger(body.stockQuantity) && (body.stockQuantity as number) >= 0 ? body.stockQuantity as number : undefined,
    isAvailable: typeof body.isAvailable === 'boolean' ? body.isAvailable : true,
    isFeatured: typeof body.isFeatured === 'boolean' ? body.isFeatured : false,
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

function categoryFrom(body: Record<string, unknown>, existing?: Category): Category | null {
  if (!validText(body.name, 120)) return null;
  if (body.description !== undefined &&
      (typeof body.description !== 'string' || body.description.length > 2000)) return null;
  const name = body.name.trim();
  const slug = validText(body.slug, 140) ? slugify(body.slug) : slugify(name);
  if (!slug) return null;
  if (body.image !== undefined && (typeof body.image !== 'string' || body.image.length > 2000 ||
      (body.image !== '' && !/^https?:\/\/\S+$/i.test(body.image.trim())))) return null;
  const now = new Date().toISOString();
  return {
    id: existing?.id || randomBytes(12).toString('hex'),
    name,
    slug,
    description: typeof body.description === 'string'
      ? body.description.trim().slice(0, 2000)
      : existing?.description || '',
    image: typeof body.image === 'string' ? body.image.trim() : existing?.image || '',
    isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

function duplicateSlug(slug: string, items: Array<{ slug: string; id: string }>, currentId?: string): boolean {
  return items.some((item) => item.slug === slug && item.id !== currentId);
}

function asyncRoute(handler: (request: Request, response: Response) => Promise<void>) {
  return (request: Request, response: Response, next: NextFunction) => {
    handler(request, response).catch(next);
  };
}

app.get('/api/v1/health', (_request, response) => response.json({ status: 'ok' }));

app.post('/api/v1/admin/login', rateLimit(8, 15 * 60 * 1000), (request, response) => {
  const { username, password } = request.body || {};
  const candidate = typeof password === 'string' ? scryptSync(password, passwordSalt, 64) : Buffer.alloc(64);
  const valid = typeof username === 'string' && username === adminUsername &&
    candidate.length === passwordHash.length && timingSafeEqual(candidate, passwordHash);
  if (!valid) {
    response.status(401).json({ error: 'Invalid username or password.' });
    return;
  }
  response.json({ token: issueToken(), expiresIn: 28800 });
});

app.get('/api/v1/products', (request, response) => {
  if ((request.query.page !== undefined && typeof request.query.page !== 'string') ||
      (request.query.limit !== undefined && typeof request.query.limit !== 'string')) {
    response.status(400).json({ error: 'Page and limit must be positive integers.' });
    return;
  }
  const page = Number(request.query.page || 1);
  const limit = Number(request.query.limit || 12);
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1) {
    response.status(400).json({ error: 'Page and limit must be positive integers.' });
    return;
  }
  const boundedLimit = Math.min(100, limit);
  if (request.query.search !== undefined &&
      (typeof request.query.search !== 'string' || request.query.search.length > 200)) {
    response.status(400).json({ error: 'Search must be a string of 200 characters or fewer.' });
    return;
  }
  const search = (request.query.search || '').trim().toLowerCase();
  const categories = queryValues(request.query.category);
  const brands = queryValues(request.query.brand);
  const availability = queryValues(request.query.availability);
  if (!validQueryList(request.query.category, 140) || !validQueryList(request.query.brand, 120) ||
      !validQueryList(request.query.availability, 40) ||
      [...categories, ...brands].some((value) => value.length > 140) ||
      availability.some((value) => !['in stock at shop', 'available on request', 'low stock', 'out of stock'].includes(value))) {
    response.status(400).json({ error: 'One or more product filter values are invalid.' });
    return;
  }
  if (request.query.sort !== undefined && typeof request.query.sort !== 'string') {
    response.status(400).json({ error: 'Sort must be a string.' });
    return;
  }
  const isAvailable = request.query.isAvailable;
  if (isAvailable !== undefined && isAvailable !== 'true' && isAvailable !== 'false') {
    response.status(400).json({ error: 'isAvailable must be true or false.' });
    return;
  }
  if ((request.query.minPrice !== undefined && typeof request.query.minPrice !== 'string') ||
      (request.query.maxPrice !== undefined && typeof request.query.maxPrice !== 'string')) {
    response.status(400).json({ error: 'Invalid price range.' });
    return;
  }
  const minPrice = request.query.minPrice === undefined ? 0 : Number(request.query.minPrice);
  const maxPrice = request.query.maxPrice === undefined ? Number.POSITIVE_INFINITY : Number(request.query.maxPrice);
  if (!Number.isFinite(minPrice) || minPrice < 0 || Number.isNaN(maxPrice) || maxPrice < minPrice ||
      (request.query.maxPrice !== undefined && !Number.isFinite(maxPrice))) {
    response.status(400).json({ error: 'Invalid price range.' });
    return;
  }
  const sort = String(request.query.sort || 'newest');
  if (!['newest', 'featured', 'name', 'name-asc', 'price-asc', 'price-desc'].includes(sort)) {
    response.status(400).json({ error: 'Sort must be newest, featured, name, name-asc, price-asc, or price-desc.' });
    return;
  }
  const categoryNames = categories.map((category) =>
    database.categories.find((item) => item.slug.toLowerCase() === category)?.name.toLowerCase() || category
  );
  const searchFields = (product: Product) => [
    product.name, product.sku, product.brand, product.category, product.description,
    ...Object.values(product.specifications || {}),
  ].filter((field): field is string => typeof field === 'string').join(' ').toLowerCase();
  let products = database.products.filter((product) =>
    product.isActive && (!search || searchFields(product).includes(search)) &&
    (!categoryNames.length || categoryNames.some((category) => categoryMatches(product.category.toLowerCase(), category))) &&
    (!brands.length || brands.includes((product.brand || '').toLowerCase())) &&
    (!availability.length || availability.includes(productStockStatus(product).toLowerCase())) &&
    (isAvailable === undefined || product.isAvailable === (isAvailable === 'true')) &&
    product.price >= minPrice && product.price <= maxPrice
  );
  products = [...products].sort((a, b) => sort === 'name' || sort === 'name-asc' ? a.name.localeCompare(b.name)
    : sort === 'price-asc' ? a.price - b.price
    : sort === 'price-desc' ? b.price - a.price
    : sort === 'featured' ? Number(b.isFeatured) - Number(a.isFeatured)
    : b.createdAt.localeCompare(a.createdAt));
  const total = products.length;
  response.json({ data: products.slice((page - 1) * boundedLimit, page * boundedLimit), pagination: { page, limit: boundedLimit, total, pages: Math.ceil(total / boundedLimit) } });
});

app.get('/api/v1/products/:slug', (request, response) => {
  const product = database.products.find((item) => item.slug === request.params.slug && item.isActive);
  if (!product) {
    response.status(404).json({ error: 'Product not found.' });
    return;
  }
  response.json({ data: product });
});

app.get('/api/v1/categories', (_request, response) => {
  response.json({ data: database.categories.filter((category) => category.isActive) });
});

app.get('/api/v1/categories/:slug', (request, response) => {
  const category = database.categories.find((item) => item.slug === request.params.slug && item.isActive);
  if (!category) {
    response.status(404).json({ error: 'Category not found.' });
    return;
  }
  response.json({ data: { ...category, products: database.products.filter((product) => product.isActive && categoryMatches(product.category.toLowerCase(), category.name.toLowerCase())) } });
});

app.get('/api/v1/services', (_request, response) => {
  response.json({ data: database.services.filter((service) => service.isActive !== false) });
});

app.get('/api/v1/settings/public', (_request, response) => {
  response.set('Cache-Control', 'no-store');
  response.json({ data: database.settings });
});

app.post('/api/v1/contact', rateLimit(5, 15 * 60 * 1000), asyncRoute(async (request, response) => {
  const { name, email, phone, subject, message } = request.body || {};
  if (!validText(name, 120) || !validText(subject, 160) || !validText(message, 3000) ||
      (email !== undefined && (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) ||
      (phone !== undefined && (typeof phone !== 'string' || phone.length > 40))) {
    response.status(400).json({ error: 'Enter a valid name, subject, message, and optional contact details.' });
    return;
  }
  const enquiry: Enquiry = {
    id: randomBytes(12).toString('hex'),
    name: name.trim(),
    email: email?.trim(),
    phone: phone?.trim(),
    subject: subject.trim(),
    message: message.trim(),
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  database.enquiries.unshift(enquiry);
  await persistDatabase();
  response.status(201).json({ message: 'Enquiry received.', data: { id: enquiry.id } });
}));

app.use('/api/v1/admin', requireAdmin);

const imageMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function matchesImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === 'image/gif') return buffer.subarray(0, 6).toString('ascii').match(/^GIF8[79]a$/) !== null;
  if (mimeType === 'image/webp') return buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}

app.post(
  '/api/v1/admin/images',
  rateLimit(10, 15 * 60 * 1000),
  express.raw({ type: [...imageMimeTypes], limit: '5mb' }),
  asyncRoute(async (request, response) => {
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
    if (!privateKey) {
      response.status(503).json({ error: 'Image uploads are not configured on the server.' });
      return;
    }

    const mimeType = request.header('content-type')?.toLowerCase() || '';
    const fileName = request.query.fileName;
    if (!imageMimeTypes.has(mimeType) || !Buffer.isBuffer(request.body) ||
        request.body.length === 0 || !matchesImageSignature(request.body, mimeType)) {
      response.status(400).json({ error: 'Choose a valid JPEG, PNG, WebP, or GIF image.' });
      return;
    }
    if (typeof fileName !== 'string' || fileName.length > 255) {
      response.status(400).json({ error: 'A valid image file name is required.' });
      return;
    }

    const baseName = fileName.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80) || 'product-image';
    const uploadFileName = `${baseName}${imageExtensions[mimeType]}`;
    const formData = new FormData();
    const imageBytes = new Uint8Array(request.body.length);
    imageBytes.set(request.body);
    formData.append('file', new Blob([imageBytes], { type: mimeType }), uploadFileName);
    formData.append('fileName', uploadFileName);
    const folder = request.query.folder === 'categories' || request.query.folder === 'services'
      ? request.query.folder
      : 'products';
    formData.append('folder', `/${folder}`);

    const imageKitResponse = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString('base64')}`,
      },
      body: formData,
      signal: AbortSignal.timeout(30_000),
    });
    const imageKitResult: unknown = await imageKitResponse.json().catch(() => null);
    if (!imageKitResponse.ok) {
      console.error(`ImageKit upload failed with status ${imageKitResponse.status}.`);
      response.status(502).json({ error: 'ImageKit could not upload this image.' });
      return;
    }
    if (!imageKitResult || typeof imageKitResult !== 'object' || !('url' in imageKitResult) ||
        typeof imageKitResult.url !== 'string') {
      console.error('ImageKit returned an invalid image upload response.');
      response.status(502).json({ error: 'ImageKit returned an invalid upload response.' });
      return;
    }
    response.status(201).json({ data: { url: imageKitResult.url } });
  }),
  (error: unknown, _request: Request, response: Response, next: NextFunction) => {
    if (error && typeof error === 'object' && 'status' in error && error.status === 413) {
      response.status(413).json({ error: 'Image files must be 5 MB or smaller.' });
      return;
    }
    next(error);
  },
);

app.get('/api/v1/admin/products', (_request, response) => {
  response.json({ data: database.products });
});

app.post('/api/v1/admin/products', asyncRoute(async (request, response) => {
  const product = productFrom(request.body || {});
  if (!product) {
    response.status(400).json({ error: 'A product name, category, and non-negative price are required.' });
    return;
  }
  if (duplicateSlug(product.slug, database.products) || (product.sku && database.products.some((item) => item.sku === product.sku))) {
    response.status(409).json({ error: 'Product slug or SKU already exists.' });
    return;
  }
  if (usingMongo) {
    await upsertCatalogueDocument(ProductModel, product);
    database.products.unshift(product);
  } else {
    database.products.unshift(product);
    try {
      await persistDatabase();
    } catch (error) {
      database.products.shift();
      throw error;
    }
  }
  response.status(201).json({ data: product });
}));

app.put('/api/v1/admin/products/:id', asyncRoute(async (request, response) => {
  const index = database.products.findIndex((product) => product.id === request.params.id);
  if (index < 0) {
    response.status(404).json({ error: 'Product not found.' });
    return;
  }
  const product = productFrom(request.body || {}, database.products[index]);
  if (!product) {
    response.status(400).json({ error: 'A product name, category, and non-negative price are required.' });
    return;
  }
  if (duplicateSlug(product.slug, database.products, product.id) || (product.sku && database.products.some((item) => item.id !== product.id && item.sku === product.sku))) {
    response.status(409).json({ error: 'Product slug or SKU already exists.' });
    return;
  }
  if (usingMongo) {
    await upsertCatalogueDocument(ProductModel, product);
    database.products[index] = product;
  } else {
    const previousProduct = database.products[index];
    database.products[index] = product;
    try {
      await persistDatabase();
    } catch (error) {
      database.products[index] = previousProduct;
      throw error;
    }
  }
  response.json({ data: product });
}));

app.delete('/api/v1/admin/products/:id', asyncRoute(async (request, response) => {
  const index = database.products.findIndex((item) => item.id === request.params.id);
  if (index < 0) {
    response.status(404).json({ error: 'Product not found.' });
    return;
  }
  const [product] = database.products.splice(index, 1);
  if (usingMongo) {
    try {
      await deleteCatalogueDocument(ProductModel, product.id);
    } catch (error) {
      database.products.splice(index, 0, product);
      throw error;
    }
  } else {
    try {
      await persistDatabase();
    } catch (error) {
      database.products.splice(index, 0, product);
      throw error;
    }
  }
  response.json({ message: 'Product deleted.' });
}));

app.post('/api/v1/admin/categories', asyncRoute(async (request, response) => {
  const category = categoryFrom(request.body || {});
  if (!category) {
    response.status(400).json({ error: 'A valid category name is required.' });
    return;
  }
  if (duplicateSlug(category.slug, database.categories)) {
    response.status(409).json({ error: 'Category slug already exists.' });
    return;
  }
  if (usingMongo) {
    await upsertCatalogueDocument(CategoryModel, category);
    database.categories.push(category);
  } else {
    database.categories.push(category);
    try {
      await persistDatabase();
    } catch (error) {
      database.categories.pop();
      throw error;
    }
  }
  response.status(201).json({ data: category });
}));

app.put('/api/v1/admin/categories/:id', asyncRoute(async (request, response) => {
  const index = database.categories.findIndex((item) => item.id === request.params.id);
  if (index < 0) {
    response.status(404).json({ error: 'Category not found.' });
    return;
  }
  const category = categoryFrom(request.body || {}, database.categories[index]);
  if (!category) {
    response.status(400).json({ error: 'A valid category name is required.' });
    return;
  }
  if (duplicateSlug(category.slug, database.categories, category.id)) {
    response.status(409).json({ error: 'Category slug already exists.' });
    return;
  }
  const previousCategory = database.categories[index];
  const updatedProducts = database.products.map((product) => ({ ...product }));
  if (category.name.toLowerCase() !== previousCategory.name.toLowerCase()) {
    const previousName = previousCategory.name.toLowerCase();
    const previousSlug = previousCategory.slug.toLowerCase();
    updatedProducts.forEach((product) => {
      if (categoryMatches(product.category.toLowerCase(), previousName) || product.category.toLowerCase() === previousSlug) {
        product.category = category.name;
        product.updatedAt = new Date().toISOString();
      }
    });
  }
  if (usingMongo) {
    const renamedProducts = updatedProducts.filter((product, productIndex) =>
      product.category !== database.products[productIndex].category
    );
    await Promise.all([
      upsertCatalogueDocument(CategoryModel, category),
      ...renamedProducts.map((product) => upsertCatalogueDocument(ProductModel, product)),
    ]);
    database.products = updatedProducts;
    database.categories[index] = category;
  } else {
    const previousProducts = database.products;
    database.products = updatedProducts;
    database.categories[index] = category;
    try {
      await persistDatabase();
    } catch (error) {
      database.products = previousProducts;
      database.categories[index] = previousCategory;
      throw error;
    }
  }
  response.json({ data: category });
}));

app.delete('/api/v1/admin/categories/:id', asyncRoute(async (request, response) => {
  const category = database.categories.find((item) => item.id === request.params.id);
  if (!category) {
    response.status(404).json({ error: 'Category not found.' });
    return;
  }
  const linkedProducts = database.products.filter((product) =>
    categoryMatches(product.category.trim().toLowerCase(), category.name.trim().toLowerCase()) ||
    product.category.trim().toLowerCase() === category.slug.trim().toLowerCase()
  );
  if (linkedProducts.length > 0) {
    response.status(409).json({
      error: `This category is used by ${linkedProducts.length} product${linkedProducts.length === 1 ? '' : 's'} and cannot be deleted.`,
    });
    return;
  }
  const previousCategories = database.categories;
  const updatedCategories = database.categories.filter((item) => item.id !== category.id);
  if (usingMongo) {
    await deleteCatalogueDocument(CategoryModel, category.id);
    database.categories = updatedCategories;
  } else {
    database.categories = updatedCategories;
    try {
      await persistDatabase();
    } catch (error) {
      database.categories = previousCategories;
      throw error;
    }
  }
  response.json({ message: 'Category deleted.' });
}));

app.get('/api/v1/admin/enquiries', (_request, response) => {
  response.json({ data: database.enquiries });
});

app.patch('/api/v1/admin/enquiries/:id', asyncRoute(async (request, response) => {
  const enquiry = database.enquiries.find((item) => item.id === request.params.id);
  const status = request.body?.status;
  if (!enquiry) {
    response.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (!['new', 'read', 'archived'].includes(status)) {
    response.status(400).json({ error: 'Status must be new, read, or archived.' });
    return;
  }
  enquiry.status = status;
  await persistDatabase();
  response.json({ data: enquiry });
}));

app.patch('/api/v1/admin/settings', asyncRoute(async (request, response) => {
  const allowed = ['businessName', 'logo', 'address', 'phone', 'email', 'whatsapp', 'landmark', 'googleMapsQuery', 'operationalDays', 'openingHours', 'closingHours', 'socialLinks'];
  const changes = Object.fromEntries(Object.entries(request.body || {}).filter(([key]) => allowed.includes(key)));
  if (Object.keys(changes).length === 0) {
    response.status(400).json({ error: 'Provide at least one supported settings field.' });
    return;
  }
  if (usingMongo) {
    // Write only the changed fields straight to MongoDB and return the stored document,
    // so the response (and every later reload) reflects exactly what was saved.
    const saved = await BusinessSettingsModel.findOneAndUpdate(
      { id: 'public' },
      { $set: changes, $setOnInsert: { ...Object.fromEntries(Object.entries(database.settings).filter(([key]) => !(key in changes) && key !== 'id')), id: 'public' } },
      { upsert: true, new: true },
    ).exec();
    database.settings = cleanMongoDocuments([saved])[0];
  } else {
    database.settings = { ...database.settings, ...changes };
    await persistDatabase();
  }
  response.json({ data: database.settings });
}));

app.post('/api/v1/admin/services', asyncRoute(async (request, response) => {
  const changes = serviceChangesFrom(request.body || {});
  if (!changes || !changes.name) {
    response.status(400).json({ error: 'A valid service name is required.' });
    return;
  }
  const service: Service = {
    id: randomBytes(12).toString('hex'),
    name: changes.name,
    description: changes.description || '',
    price: changes.price ?? null,
    isActive: changes.isActive ?? true,
    category: changes.category ?? 'xerox',
    image: changes.image ?? '',
    linkUrl: changes.linkUrl ?? '',
    rateUnit: changes.rateUnit ?? '/ page',
    turnaround: changes.turnaround ?? '',
    formatsSupported: changes.formatsSupported ?? '',
    paperStock: changes.paperStock ?? '',
    badges: changes.badges ?? [],
    volumeNote: changes.volumeNote ?? '',
    isCustomQuote: changes.isCustomQuote ?? false,
  };
  database.services.push(service);
  try {
    await persistDatabase();
  } catch (error) {
    database.services.pop();
    throw error;
  }
  response.status(201).json({ data: service });
}));

app.put('/api/v1/admin/services/:id', asyncRoute(async (request, response) => {
  const service = database.services.find((item) => item.id === request.params.id);
  if (!service) {
    response.status(404).json({ error: 'Service not found.' });
    return;
  }
  const changes = serviceChangesFrom(request.body || {});
  if (!changes) {
    response.status(400).json({ error: 'Provide valid service details to update.' });
    return;
  }
  const previous = { ...service };
  Object.assign(service, changes);
  try {
    await persistDatabase();
  } catch (error) {
    Object.assign(service, previous);
    throw error;
  }
  response.json({ data: service });
}));

app.delete('/api/v1/admin/services/:id', asyncRoute(async (request, response) => {
  const index = database.services.findIndex((item) => item.id === request.params.id);
  if (index < 0) {
    response.status(404).json({ error: 'Service not found.' });
    return;
  }
  const [service] = database.services.splice(index, 1);
  try {
    await persistDatabase();
  } catch (error) {
    database.services.splice(index, 0, service);
    throw error;
  }
  response.json({ message: 'Service deleted.' });
}));

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});
if (!process.env.VERCEL) {
  app.use(express.static(path.resolve(process.cwd(), 'dist')));
  app.get('*', (_request, response, next) => {
    response.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'), (error) => {
      if (error) next(error);
    });
  });
}
app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  console.error('API request failed:', error);
  if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
    response.status(409).json({ error: 'A product or category with the same slug or SKU already exists.' });
    return;
  }
  response.status(500).json({ error: 'An unexpected server error occurred.' });
});

const port = Number(process.env.PORT || process.env.API_PORT || 3001);
if (!process.env.VERCEL) {
  loadDatabase().then(() => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`S V Copiers API listening on http://localhost:${port}/api/v1`);
      if (generatedPassword) {
        console.warn(`Temporary development admin credentials: ${adminUsername} / ${adminPassword}`);
        console.warn('Set ADMIN_PASSWORD and ADMIN_TOKEN_SECRET in .env before deployment.');
      }
      console.log(`Local data file: ${dataFile}`);
    });
  }).catch((error) => {
    console.error(`Could not load API data file at ${dataFile}:`, error);
    process.exitCode = 1;
  });
}

export default app;
