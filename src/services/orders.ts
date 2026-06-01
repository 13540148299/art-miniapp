import { request } from './request'

export type OrderStatus = 'pending_payment' | 'paid' | 'completed' | 'cancelled'

export type OrderItem = {
  id: number
  artwork_id: number
  title: string
  artist_name: string
  cover_url?: string | null
  price: number | string
  quantity: number
  subtotal: number | string
}

export type Order = {
  id: number
  order_no: string
  status: OrderStatus
  status_text: string
  total_amount: number | string
  total_quantity: number
  contact_name: string
  contact_phone: string
  shipping_address: string
  remark?: string | null
  created_at: string
  updated_at: string
  items: OrderItem[]
}

export type OrderListResponse = {
  items: Order[]
  page: number
  page_size: number
  total: number
}

export type CheckoutPayload = {
  contact_name: string
  contact_phone: string
  shipping_address: string
  remark?: string | null
}

export type OrderQuery = {
  status?: OrderStatus | ''
  page?: number
  page_size?: number
}

function cleanOrderQuery(params: OrderQuery) {
  const query: OrderQuery = {}
  Object.entries(params).forEach(([key, value]) => {
    // 小程序 GET 请求会序列化空值，这里统一移除空筛选条件。
    if (value === undefined || value === null || value === '') {
      return
    }
    query[key as keyof OrderQuery] = value as never
  })
  return query
}

export function getOrders(params: OrderQuery = {}) {
  return request<OrderListResponse>({
    url: '/users/orders',
    method: 'GET',
    data: cleanOrderQuery(params),
  })
}

export function getOrder(id: string | number) {
  return request<Order>({
    url: `/users/orders/${id}`,
    method: 'GET',
  })
}

export function checkoutOrder(payload: CheckoutPayload) {
  return request<Order>({
    url: '/users/orders/checkout',
    method: 'POST',
    data: payload,
  })
}

export function cancelOrder(id: string | number) {
  return request<Order>({
    url: `/users/orders/${id}/cancel`,
    method: 'PATCH',
  })
}

export function payOrder(id: string | number) {
  return request<Order>({
    url: `/users/orders/${id}/pay`,
    method: 'PATCH',
  })
}

export function completeOrder(id: string | number) {
  return request<Order>({
    url: `/users/orders/${id}/complete`,
    method: 'PATCH',
  })
}

export function formatDateTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
