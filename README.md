# 📱 MobileHub — Flagship Smartphone E-Commerce & AI Comparison Platform

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue?style=flat-square&logo=typescript)
![React](https://img.shields.io/badge/React-19.0-61dafb?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-6.2-646cff?style=flat-square&logo=vite)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4.1-38bdf8?style=flat-square&logo=tailwindcss)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-2.5_Flash-8e44ad?style=flat-square&logo=google)

**MobileHub** is a state-of-the-art e-commerce platform engineered for smartphone shopping, real-time technical specification comparisons, verified customer reviews, user profile & order tracking, and an administrative control panel with revenue analytics. Integrated with Google Gemini 2.5 AI for natural language smartphone recommendations.

---

## ✨ Key Features

- 📱 **Flagship Smartphone Catalog**: Browse Apple, Samsung Galaxy, Google Pixel, OnePlus, Xiaomi, and Nothing Phone devices with high-res imagery, discounts, and real-time stock indicators.
- 🔄 **Side-by-Side Spec Comparison**: Select up to 4 smartphones to visually compare Display, Processor, RAM, Storage, Camera, Battery, OS, and Price.
- 🤖 **Gemini 2.5 AI Shopping Assistant**: Powered by `@google/genai` to answer customer queries, recommend phones based on budget, and compare device features in natural language.
- 🛍️ **User Cart & Express Checkout**: Insured shipping calculations, coupon discounts, address inputs, and payment choices (Credit Card, Cash on Delivery, UPI).
- 🔐 **JWT Authentication & Profile Management**: Account registration, session token security, wishlist saving, user address management, and order status timeline tracking.
- 📊 **Administrative Console**: KPI metrics (Total Revenue, Orders, Products, Units Sold), low-stock warning alerts, full inventory manager (Add/Edit/Delete devices), and order status editor.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| **Backend API** | Node.js, Express, TypeScript, JWT Session Authentication |
| **AI Advisor** | Google Gen AI SDK (`@google/genai`), Gemini 2.5 Flash |
| **Build & Tooling** | Vite 6, tsx runtime, esbuild |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher

### 2. Installation & Setup

1. **Clone or Download the Repository**:
   ```bash
   cd E-Commerce-main
   ```

2. **Install Project Dependencies**:
   ```bash
   npm install
   ```
   *Note for Windows PowerShell users:* If script execution policy blocks `.ps1`, run `npm.cmd install`.

3. **Configure Environment Variables**:
   Create or edit `.env.local` in the project root:
   ```env
   GEMINI_API_KEY="your_actual_gemini_api_key_here"
   APP_URL="http://localhost:3000"
   JWT_SECRET="mobilehub_super_secret_session_key_9988"
   ```

4. **Start Development Server**:
   ```bash
   npm run dev
   ```
   *(Or `npm.cmd run dev` on Windows PowerShell)*

5. **Access Application**:
   Open **`http://localhost:3000`** in your browser.

---

## 🔑 Pre-seeded Demo Accounts

| Role | Email | Password | Features Accessible |
| :--- | :--- | :--- | :--- |
| **Customer User** | `john@example.com` | `user123` | Cart, Wishlist, Address Editor, Order History |
| **Administrator** | `admin@mobilehub.com` | `admin123` | Revenue Metrics, Inventory Manager, Order Status Editor |

---

## 📦 Scripts Overview

- `npm run dev`: Launch Express server with integrated Vite middleware.
- `npm run build`: Compile client production bundle (`dist/`) and bundle server (`dist/server.cjs`).
- `npm run start`: Launch compiled production server (`node dist/server.cjs`).
- `npm run lint`: Run TypeScript type checking across server and client (`tsc --noEmit`).

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
