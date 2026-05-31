import { request, saveToken } from './request'
import type { Artwork } from './artworks'

export type UserProfile = {
  id: number
  nickname?: string | null
  avatar_url?: string | null
  phone?: string | null
  status: string
}

export type WechatLoginPayload = {
  code: string
  nickname?: string
  avatar_url?: string
}

export type PhoneCodeResult = {
  phone: string
  expires_in: number
  cooldown_seconds: number
  debug_code?: string | null
}

export type PhoneLoginPayload = {
  phone: string
  code: string
  nickname?: string
}

export type Interaction = {
  artwork_id: number
  is_favorited: boolean
  is_liked: boolean
  like_count: number
}

type LoginResult = { access_token: string; token_type: string; user: UserProfile }

function persistLoginResult(result: LoginResult) {
  saveToken(result.access_token)
  return result
}

export function loginWithWechat(payload: WechatLoginPayload) {
  return request<LoginResult>({
    url: '/users/login/wechat',
    method: 'POST',
    data: payload,
  }).then(persistLoginResult)
}

export function sendPhoneCode(phone: string) {
  return request<PhoneCodeResult>({
    url: '/users/phone-code',
    method: 'POST',
    data: { phone },
  })
}

export function loginWithPhone(payload: PhoneLoginPayload) {
  return request<LoginResult>({
    url: '/users/login/phone',
    method: 'POST',
    data: payload,
  }).then(persistLoginResult)
}

export function getMe() {
  return request<UserProfile>({
    url: '/users/me',
    method: 'GET',
  })
}

export function updateMe(payload: Pick<UserProfile, 'nickname' | 'avatar_url'>) {
  return request<UserProfile>({
    url: '/users/me',
    method: 'PATCH',
    data: payload,
  })
}

export function getFavorites() {
  return request<{ items: Artwork[]; total: number }>({
    url: '/users/favorites',
    method: 'GET',
  })
}

export function addFavorite(artworkId: number) {
  return request<Interaction>({
    url: `/users/favorites/${artworkId}`,
    method: 'POST',
  })
}

export function removeFavorite(artworkId: number) {
  return request<Interaction>({
    url: `/users/favorites/${artworkId}`,
    method: 'DELETE',
  })
}

export function addLike(artworkId: number) {
  return request<Interaction>({
    url: `/users/likes/${artworkId}`,
    method: 'POST',
  })
}

export function removeLike(artworkId: number) {
  return request<Interaction>({
    url: `/users/likes/${artworkId}`,
    method: 'DELETE',
  })
}

export function getInteraction(artworkId: number) {
  return request<Interaction>({
    url: `/users/artworks/${artworkId}/interaction`,
    method: 'GET',
  })
}
