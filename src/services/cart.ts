import type { Artwork } from './artworks'
import { request } from './request'

const DEFAULT_STOCK = 99

export type CartItem = {
  artwork_id: number
  title: string
  artist_name: string
  cover_url?: string | null
  price: number | string
  stock_count: number
  quantity: number
  subtotal: number | string
}

export type CartResult = {
  items: CartItem[]
  total_quantity: number
  total_amount: number | string
}

export function getArtworkStock(artwork: Artwork) {
  return artwork.stock_count ?? artwork.stock_quantity ?? artwork.inventory_count ?? DEFAULT_STOCK
}

export function getStockText(artwork: Artwork) {
  const stock = getArtworkStock(artwork)
  return stock >= DEFAULT_STOCK ? '库存充足' : `库存 ${stock}`
}

export function getArtworkPrice(artwork: Artwork) {
  return Number(artwork.price ?? 0)
}

export function formatPrice(price: number | string) {
  return `¥${Number(price || 0).toFixed(2)}`
}

export function getCartItems() {
  return request<CartResult>({
    url: '/users/cart',
    method: 'GET',
  })
}

export function addToCart(artwork: Artwork, quantity = 1) {
  const stock = getArtworkStock(artwork)
  if (stock <= 0) {
    throw new Error('库存不足')
  }

  return request<CartResult>({
    url: '/users/cart',
    method: 'POST',
    data: {
      artwork_id: artwork.id,
      quantity,
    },
  })
}

export function updateCartQuantity(artworkId: number, quantity: number) {
  return request<CartResult>({
    url: `/users/cart/${artworkId}`,
    method: 'PATCH',
    data: { quantity },
  })
}

export function removeCartItem(artworkId: number) {
  return request<CartResult>({
    url: `/users/cart/${artworkId}`,
    method: 'DELETE',
  })
}

export function clearCart() {
  return request<CartResult>({
    url: '/users/cart',
    method: 'DELETE',
  })
}
