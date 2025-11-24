// API Configuration
export const API_BASE_URL =
  process.env.NODE_ENV === "production"
    ? "https://polartask.cc"
    : "http://localhost:3000"

// Stripe Configuration
export const STRIPE_PRICE_ID = "price_1SVvzJ2RSgXqfKsrZU2NZFmT" // $9/seat/month
export const STRIPE_PRODUCT_ID = "prod_TSrixLxZD35XJX" // PolarTask Plus
