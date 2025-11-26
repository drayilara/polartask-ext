// API Configuration
export const API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://polartask.cc"
    : "http://localhost:3000"

// Stripe Configuration - automatically switches based on environment
export const STRIPE_PRICE_ID =
  process.env.NODE_ENV === "production"
    ? "price_1SWxiYCzKU131nahuc39Nlx5"  // Production: $9/seat/month
    : "price_1SVvzJ2RSgXqfKsrZU2NZFmT"  // Test: $9/seat/month

export const STRIPE_PRODUCT_ID =
  process.env.NODE_ENV === "production"
    ? "prod_TTvZvWwZUVFGhg"   // Production: PolarTask Plus
    : "prod_TSrixLxZD35XJX"   // Test: PolarTask Plus
