import express, { Request, Response, NextFunction } from "express";
import path from "path";
import * as jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { Database, User, Product, Order, Review, OrderItem } from "./server/db.js";

// Ensure type definitions and env configs are handled
import dotenv from "dotenv";
dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "mobilehub_super_secret_session_key_9988";

// Middleware
app.use(express.json());

// Helper standard responses
const errorResponse = (res: Response, status: number, message: string) => {
  return res.status(status).json({ success: false, message });
};

// --- AUTHENTICATION MIDDLEWARE ---
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: "admin" | "user";
  };
}

const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return errorResponse(res, 401, "Access denied. Token missing.");
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: "admin" | "user" };
    req.user = verified;
    next();
  } catch (err) {
    return errorResponse(res, 403, "Invalid or expired token.");
  }
};

const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  authenticateToken(req, res, () => {
    if (req.user && req.user.role === "admin") {
      next();
    } else {
      return errorResponse(res, 403, "Forbidden. Administrator privileges required.");
    }
  });
};

// --- API ENDPOINTS ---

// 1. User Authentication Routes
app.post("/api/auth/register", (req: Request, res: Response) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password || !phone) {
    return errorResponse(res, 400, "Please provide all required fields: name, email, password, phone.");
  }

  const existing = Database.getUserByEmail(email);
  if (existing) {
    return errorResponse(res, 400, "A user with this email address already exists.");
  }

  try {
    const passwordHash = bcrypt.hashSync(password, 10);
    const newUser = Database.createUser({
      name,
      email,
      passwordHash,
      role: "user",
      address: null,
      phone
    });

    const token = jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role }, JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({
      success: true,
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        phone: newUser.phone,
        address: newUser.address,
        wishlist: newUser.wishlist,
        cart: newUser.cart
      }
    });
  } catch (e) {
    return errorResponse(res, 500, "Registration failed due to a server error.");
  }
});

app.post("/api/auth/login", (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return errorResponse(res, 400, "Please enter your email and password.");
  }

  const user = Database.getUserByEmail(email);
  if (!user) {
    return errorResponse(res, 401, "Invalid email or password.");
  }

  const validPass = bcrypt.compareSync(password, user.passwordHash);
  if (!validPass) {
    return errorResponse(res, 401, "Invalid email or password.");
  }

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "7d" });

  res.json({
    success: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      wishlist: user.wishlist,
      cart: user.cart
    }
  });
});

app.get("/api/auth/me", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return errorResponse(res, 401, "Unauthorized");

  const user = Database.getUserById(req.user.id);
  if (!user) {
    return errorResponse(res, 404, "User profile not found.");
  }

  res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      wishlist: user.wishlist,
      cart: user.cart
    }
  });
});

app.put("/api/auth/profile", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) return errorResponse(res, 401, "Unauthorized");
  const { name, phone, address } = req.body;

  const updated = Database.updateUser(req.user.id, {
    ...(name && { name }),
    ...(phone && { phone }),
    ...(address !== undefined && { address })
  });

  if (!updated) {
    return errorResponse(res, 404, "User profile could not be updated.");
  }

  res.json({
    success: true,
    user: {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone,
      address: updated.address,
      wishlist: updated.wishlist,
      cart: updated.cart
    }
  });
});

// 2. Product Catalog Routes
app.get("/api/products", (req: Request, res: Response) => {
  const { search, brand, minPrice, maxPrice, sortBy, page, limit } = req.query;

  let products = Database.getProducts();

  // Keyword search
  if (search) {
    const term = String(search).toLowerCase();
    products = products.filter(
      p =>
        p.name.toLowerCase().includes(term) ||
        p.brand.toLowerCase().includes(term) ||
        p.model.toLowerCase().includes(term) ||
        p.description.toLowerCase().includes(term)
    );
  }

  // Brand filter
  if (brand) {
    const brandStr = String(brand).toLowerCase();
    products = products.filter(p => p.brand.toLowerCase() === brandStr);
  }

  // Price range filter
  if (minPrice) {
    products = products.filter(p => p.price * (1 - p.discount/100) >= Number(minPrice));
  }
  if (maxPrice) {
    products = products.filter(p => p.price * (1 - p.discount/100) <= Number(maxPrice));
  }

  // Sorting
  if (sortBy) {
    const sort = String(sortBy);
    if (sort === "price-low") {
      products.sort((a, b) => (a.price * (1 - a.discount/100)) - (b.price * (1 - b.discount/100)));
    } else if (sort === "price-high") {
      products.sort((a, b) => (b.price * (1 - b.discount/100)) - (a.price * (1 - a.discount/100)));
    } else if (sort === "rating") {
      products.sort((a, b) => b.ratings - a.ratings);
    } else if (sort === "discount") {
      products.sort((a, b) => b.discount - a.discount);
    } else {
      // Default newest-id sort
      products.sort((a, b) => b.id.localeCompare(a.id));
    }
  }

  // Pagination
  const pageNo = Number(page) || 1;
  const limitNo = Number(limit) || 9;
  const total = products.length;
  const totalPages = Math.ceil(total / limitNo);
  const paginatedProducts = products.slice((pageNo - 1) * limitNo, pageNo * limitNo);

  res.json({
    success: true,
    total,
    page: pageNo,
    limit: limitNo,
    totalPages,
    products: paginatedProducts
  });
});

// Single product details
app.get("/api/products/:id", (req: Request, res: Response) => {
  const { id } = req.params;
  const product = Database.getProductById(id);

  if (!product) {
    return errorResponse(res, 404, "Smartphone product not found");
  }

  // Fetch related products (same brand, or general other smartphones)
  const all = Database.getProducts();
  const related = all
    .filter(p => p.id !== product.id && (p.brand === product.brand || p.price >= product.price - 300))
    .slice(0, 4);

  res.json({
    success: true,
    product,
    related
  });
});

// Add Review Endpoint
app.post("/api/products/:id/review", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { rating, comment } = req.body;

  if (!rating || !comment) {
    return errorResponse(res, 400, "Please provide a rating (1-5) and a written comment.");
  }

  const product = Database.getProductById(id);
  if (!product) {
    return errorResponse(res, 404, "Smartphone product not found.");
  }

  const user = Database.getUserById(req.user!.id);
  if (!user) {
    return errorResponse(res, 404, "User profile not found.");
  }

  // Filter existing review from same user and replace, or push brand new
  const reviews = product.reviews.filter(r => r.userId !== user.id);
  const newReview: Review = {
    userId: user.id,
    userName: user.name,
    rating: Number(rating),
    comment,
    date: new Date().toISOString().split("T")[0]
  };
  reviews.push(newReview);

  const updatedProduct = Database.updateProduct(id, { reviews });
  if (!updatedProduct) {
    return errorResponse(res, 500, "Review could not be submitted.");
  }

  res.json({
    success: true,
    message: "Thank you! Your feedback has been applied.",
    product: updatedProduct
  });
});

// Admin product control endpoints
app.post("/api/products", requireAdmin, (req: Request, res: Response) => {
  const { name, brand, model, price, discount, images, specifications, description, stock } = req.body;

  if (!name || !brand || !model || !price || !images || !specifications || !description || stock === undefined) {
    return errorResponse(res, 400, "Please fill in all product schema fields.");
  }

  const newProduct = Database.createProduct({
    name,
    brand,
    model,
    price: Number(price),
    discount: Number(discount || 0),
    images,
    specifications,
    description,
    stock: Number(stock)
  });

  res.status(201).json({
    success: true,
    product: newProduct
  });
});

app.put("/api/products/:id", requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const updates = req.body;

  const updated = Database.updateProduct(id, updates);
  if (!updated) {
    return errorResponse(res, 404, "Product not found or could not be updated.");
  }

  res.json({
    success: true,
    product: updated
  });
});

app.delete("/api/products/:id", requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const success = Database.deleteProduct(id);
  if (!success) {
    return errorResponse(res, 404, "Product not found.");
  }
  res.json({
    success: true,
    message: "Smartphone successfully removed from inventory."
  });
});

// 3. User Cart & Wishlist Sync Endpoints
app.post("/api/user/cart", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { cart } = req.body; // Array<{ productId, quantity }>

  if (!Array.isArray(cart)) {
    return errorResponse(res, 400, "Cart must be array format.");
  }

  const updated = Database.updateUser(req.user!.id, { cart });
  if (!updated) {
    return errorResponse(res, 404, "Unable to save cart changes.");
  }

  res.json({
    success: true,
    cart: updated.cart
  });
});

app.post("/api/user/wishlist", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { productId } = req.body;
  if (!productId) {
    return errorResponse(res, 400, "ProductID is required.");
  }

  const user = Database.getUserById(req.user!.id);
  if (!user) {
    return errorResponse(res, 404, "User profile not found.");
  }

  let wishlist = [...user.wishlist];
  const idx = wishlist.indexOf(productId);
  if (idx > -1) {
    wishlist.splice(idx, 1); // Remove
  } else {
    wishlist.push(productId); // Add
  }

  const updated = Database.updateUser(user.id, { wishlist });
  res.json({
    success: true,
    wishlist: updated ? updated.wishlist : []
  });
});

// 4. Checkout and Shopping Orders
app.post("/api/orders", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const { products, shippingAddress, paymentMethod } = req.body;

  if (!products || !Array.isArray(products) || products.length === 0) {
    return errorResponse(res, 400, "Cannot checkout with an empty shopping cart.");
  }
  if (!shippingAddress || !shippingAddress.street || !shippingAddress.city || !shippingAddress.state || !shippingAddress.zip || !shippingAddress.country) {
    return errorResponse(res, 400, "Please fill in a fully valid shipping address.");
  }
  if (!paymentMethod) {
    return errorResponse(res, 400, "Please select an active payment method.");
  }

  const user = Database.getUserById(req.user!.id);
  if (!user) {
    return errorResponse(res, 404, "User not found.");
  }

  // Calculate prices dynamically on the server side to protect price logic
  let totalOrderSum = 0;
  const orderItems: OrderItem[] = [];

  for (const item of products) {
    const prod = Database.getProductById(item.productId);
    if (!prod) {
      return errorResponse(res, 400, `Smartphone item ${item.productId} was not found in our catalog.`);
    }
    if (prod.stock < item.quantity) {
      return errorResponse(res, 400, `Sorry, ${prod.name} only has ${prod.stock} items left in stock.`);
    }

    const netPrice = Math.round(prod.price * (1 - prod.discount / 100));
    totalOrderSum += netPrice * item.quantity;

    orderItems.push({
      productId: prod.id,
      name: prod.name,
      price: netPrice,
      quantity: item.quantity,
      image: prod.images[0]
    });
  }

  // Create the Order
  const order = Database.createOrder({
    userId: user.id,
    userName: user.name,
    products: orderItems,
    totalPrice: totalOrderSum,
    shippingAddress,
    paymentMethod,
    paymentStatus: paymentMethod === "COD" ? "Pending" : "Paid",
    orderStatus: "Processing"
  });

  // Empty User's Cart and optionally save address to user preferences for expedited checkout next time
  Database.updateUser(user.id, {
    cart: [],
    address: user.address ? user.address : shippingAddress
  });

  res.status(201).json({
    success: true,
    message: "Thank you! Your smartphone order has been placed.",
    order
  });
});

app.get("/api/orders", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const allOrders = Database.getOrders();

  if (req.user!.role === "admin") {
    // Admins see all orders
    res.json({
      success: true,
      orders: allOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    });
  } else {
    // Normal users see their own orders
    const history = allOrders.filter(o => o.userId === req.user!.id);
    res.json({
      success: true,
      orders: history.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    });
  }
});

app.get("/api/orders/:id", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  const order = Database.getOrderById(req.params.id);
  if (!order) {
    return errorResponse(res, 404, "Smartphone order not found.");
  }

  // Lock order viewing down to the owner or admins
  if (req.user!.role !== "admin" && order.userId !== req.user!.id) {
    return errorResponse(res, 403, "Access Denied. That is not your order.");
  }

  res.json({
    success: true,
    order
  });
});

// Admin Order Status Modifier
app.put("/api/orders/:id/status", requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { orderStatus, paymentStatus } = req.body;

  const order = Database.getOrderById(id);
  if (!order) return errorResponse(res, 404, "Order not found");

  const updated = Database.updateOrder(id, {
    ...(orderStatus && { orderStatus }),
    ...(paymentStatus && { paymentStatus })
  });

  res.json({
    success: true,
    order: updated
  });
});

// 5. Admin Panel Stats & Analytics
app.get("/api/admin/stats", requireAdmin, (req: Request, res: Response) => {
  const products = Database.getProducts();
  const orders = Database.getOrders();
  const users = Database.getUsers();

  // Total sales revenue
  const totalRevenue = orders
    .filter(o => o.paymentStatus === "Paid" || o.orderStatus !== "Cancelled")
    .reduce((acc, o) => acc + o.totalPrice, 0);

  // Total quantity of items sold
  let unitsSold = 0;
  for (const o of orders) {
    if (o.orderStatus !== "Cancelled") {
      unitsSold += o.products.reduce((sum, item) => sum + item.quantity, 0);
    }
  }

  // Out of stock and Low inventory items (< 12)
  const lowStock = products
    .filter(p => p.stock < 12)
    .map(p => ({ id: p.id, name: p.name, stock: p.stock, brand: p.brand }));

  // Brands distribution
  const brandSales: Record<string, number> = {};
  const brandCounts: Record<string, number> = {};

  for (const p of products) {
    brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
  }

  for (const o of orders) {
    if (o.orderStatus !== "Cancelled") {
      for (const item of o.products) {
        // Find product brand
        const originalProduct = products.find(p => p.id === item.productId);
        const b = originalProduct ? originalProduct.brand : "Other";
        brandSales[b] = (brandSales[b] || 0) + (item.price * item.quantity);
      }
    }
  }

  // Recent order timeline
  const recentOrders = orders
    .slice(-5)
    .reverse()
    .map(o => ({
      id: o.id,
      customer: o.userName,
      amount: o.totalPrice,
      status: o.orderStatus,
      date: o.createdAt
    }));

  res.json({
    success: true,
    stats: {
      totalRevenue,
      totalOrders: orders.length,
      totalProducts: products.length,
      totalUsers: users.length,
      unitsSold,
      lowStock,
      brandSales,
      brandCounts,
      recentOrders
    }
  });
});

// 6. Gemini AI Smartphone Shopping Assistant
app.post("/api/ai/assistant", async (req: Request, res: Response) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== "string") {
    return errorResponse(res, 400, "Please provide a query prompt.");
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const isDefaultKey = !apiKey || apiKey === "MY_GEMINI_API_KEY";

  if (isDefaultKey) {
    const products = Database.getProducts();
    const recommendations = products.slice(0, 3).map(p => `• **${p.name}** ($${p.price}) - ${p.description}`).join("\n");
    return res.json({
      success: true,
      reply: `🤖 **MobileHub AI Assistant (Demo Mode)**\n\nQuery: "${prompt}"\n\n*Note: To connect live Google Gemini 2.5 AI, add your real GEMINI_API_KEY to .env.local.*\n\nHere are top smartphone recommendations:\n${recommendations}`,
      isDemo: true
    });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const products = Database.getProducts();
    const catalogSummary = products.map(p => ({
      name: p.name,
      brand: p.brand,
      price: p.price,
      specs: p.specifications
    }));

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `You are MobileHub AI, an expert smartphone consultant for MobileHub e-commerce.
Available Catalog Products: ${JSON.stringify(catalogSummary)}

User Question: ${prompt}

Give a concise, helpful, and friendly recommendation. Use bullet points or bold formatting where appropriate.`,
    });

    res.json({
      success: true,
      reply: response.text || "I processed your smartphone query.",
      isDemo: false
    });
  } catch (err: any) {
    return res.json({
      success: true,
      reply: `Gemini AI connection note: ${err.message || 'Check GEMINI_API_KEY'}. Showing local catalog matches instead.`,
      isDemo: true
    });
  }
});

// --- VITE & STATIC FILES SERVING ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Dev Mode Hook with Hot reloading disabled for platform editing safety
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Mode Serving Compiled static client side build
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server launched successfully. Listening at http://0.0.0.0:${PORT}`);
  });
}

startServer();
