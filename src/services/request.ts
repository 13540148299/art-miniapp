export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://192.168.0.105:8000/api/v1'
const API_ORIGIN = API_BASE_URL.replace(/\/api\/v\d+\/?$/, '')
export const TOKEN_STORAGE_KEY = 'ART_MINIAPP_TOKEN'

type ApiResponse<T> = {
  code: number
  message: string
  data: T
}

type RequestOptions = Omit<UniApp.RequestOptions, 'method'> & {
  method?: UniApp.RequestOptions['method'] | 'PATCH'
}

export function request<T>(options: RequestOptions): Promise<T> {
  return new Promise((resolve, reject) => {
    const token = uni.getStorageSync(TOKEN_STORAGE_KEY)
    uni.request({
      ...options,
      method: options.method as UniApp.RequestOptions['method'],
      url: `${API_BASE_URL}${options.url}`,
      header: {
        ...(options.header || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      success: (response) => {
        const body = response.data as ApiResponse<T> | undefined
        if (body?.code === 0) {
          resolve(body.data)
          return
        }
        reject(new Error(body?.message || '请求失败，请稍后重试'))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || `网络异常，请确认后端已通过局域网地址启动：${API_BASE_URL}`))
      },
    })
  })
}

export function saveToken(token: string) {
  uni.setStorageSync(TOKEN_STORAGE_KEY, token)
}

export function getToken() {
  return uni.getStorageSync(TOKEN_STORAGE_KEY) as string
}

export function clearToken() {
  uni.removeStorageSync(TOKEN_STORAGE_KEY)
}

export function resolveAssetUrl(url?: string | null) {
  if (!url) {
    return ''
  }
  if (/^https?:\/\//i.test(url)) {
    return url
  }
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`
}
