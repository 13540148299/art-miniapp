import { request } from './request'

export type CategoryNode = {
  id: number
  name: string
  description?: string | null
  parent_id: number | null
  sort_order: number
  children: CategoryNode[]
}

export function getCategories() {
  return request<{ items: CategoryNode[] }>({
    url: '/categories',
    method: 'GET',
  })
}
