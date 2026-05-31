import { request } from './request'

export type Artwork = {
  id: number
  title: string
  artist_id?: number | null
  category_id?: number | null
  category_name?: string | null
  description?: string | null
  artist_name: string
  cover_url: string
  display_url: string
  display_type: 'image' | 'video'
  media_url?: string | null
  status?: 'draft' | 'published' | 'offline'
  material?: string
  price?: number | string
  creation_year?: number | null
  sort_order?: number
  like_count?: number
  stock_count?: number
  stock_quantity?: number
  inventory_count?: number
}

export type ArtworkQuery = {
  page?: number
  page_size?: number
  keyword?: string
  artist?: string
  category?: string
  year?: number
}

export type ArtworkListResponse = {
  items: Artwork[]
  page: number
  page_size: number
  total: number
}

function cleanArtworkQuery(params: ArtworkQuery) {
  const query: ArtworkQuery = {}

  Object.entries(params).forEach(([key, value]) => {
    // GET 查询参数为空时不下发，避免小程序运行时把 undefined 序列化成字符串。
    if (value === undefined || value === null || value === '') {
      return
    }
    query[key as keyof ArtworkQuery] = value as never
  })

  return query
}

export function getArtworks(params: ArtworkQuery = {}) {
  return request<ArtworkListResponse>({
    url: '/artworks',
    method: 'GET',
    data: cleanArtworkQuery(params),
  })
}

export function getArtwork(id: string | number) {
  return request<Artwork>({
    url: `/artworks/${id}`,
    method: 'GET',
  })
}
