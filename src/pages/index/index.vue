<script setup lang="ts">
import { onShareAppMessage, onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

import { getArtworks, type Artwork } from '../../services/artworks'
import { getToken, resolveAssetUrl } from '../../services/request'
import {
  addFavorite,
  addLike,
  getInteraction,
  removeFavorite,
  removeLike,
  type Interaction,
} from '../../services/user'

const featured = ref<Artwork[]>([])
const interactions = ref<Record<number, Interaction>>({})
const currentShareArtwork = ref<Artwork | null>(null)
const previewImageUrl = ref('')
const loading = ref(false)
const actionLoading = ref(false)
const errorMessage = ref('')

const hasFeatured = computed(() => featured.value.length > 0)

function openList() {
  uni.switchTab({ url: '/pages/artworks/index' })
}

function openDetail(id: number) {
  uni.navigateTo({ url: `/pages/artwork-detail/index?id=${id}` })
}

function openImagePreview(item: Artwork) {
  const imageUrl = resolveAssetUrl(item.cover_url || item.display_url)
  if (!imageUrl) {
    uni.showToast({ title: '暂无可预览图片', icon: 'none' })
    return
  }
  previewImageUrl.value = imageUrl
}

function closeImagePreview() {
  previewImageUrl.value = ''
}

function getInteractionState(item: Artwork) {
  return (
    interactions.value[item.id] || {
      artwork_id: item.id,
      is_favorited: false,
      is_liked: false,
      like_count: item.like_count || 0,
    }
  )
}

function requireLogin() {
  if (getToken()) {
    return true
  }
  uni.showToast({ title: '请先登录', icon: 'none' })
  uni.switchTab({ url: '/pages/profile/index' })
  return false
}

async function loadFeaturedInteractions(items: Artwork[]) {
  if (!getToken()) {
    interactions.value = items.reduce<Record<number, Interaction>>((result, item) => {
      result[item.id] = getInteractionState(item)
      return result
    }, {})
    return
  }

  const result: Record<number, Interaction> = {}
  await Promise.all(
    items.map(async (item) => {
      try {
        result[item.id] = await getInteraction(item.id)
      } catch (error) {
        // 首页互动状态失败时保留作品列表展示，用户点击操作时再提示重试。
        console.warn('推荐作品互动状态加载失败', error)
        result[item.id] = getInteractionState(item)
      }
    }),
  )
  interactions.value = result
}

async function toggleFavorite(item: Artwork) {
  if (!requireLogin() || actionLoading.value) {
    return
  }

  actionLoading.value = true
  try {
    const state = getInteractionState(item)
    interactions.value[item.id] = state.is_favorited
      ? await removeFavorite(item.id)
      : await addFavorite(item.id)
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '收藏操作失败',
      icon: 'none',
    })
  } finally {
    actionLoading.value = false
  }
}

async function toggleLike(item: Artwork) {
  if (!requireLogin() || actionLoading.value) {
    return
  }

  actionLoading.value = true
  try {
    const state = getInteractionState(item)
    interactions.value[item.id] = state.is_liked
      ? await removeLike(item.id)
      : await addLike(item.id)
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '点赞操作失败',
      icon: 'none',
    })
  } finally {
    actionLoading.value = false
  }
}

function prepareShare(item: Artwork) {
  currentShareArtwork.value = item
}

onShareAppMessage(() => {
  const item = currentShareArtwork.value
  if (!item) {
    return {
      title: '艺术作品浏览与收藏小程序',
      path: '/pages/index/index',
    }
  }

  return {
    title: `推荐作品：${item.title}`,
    path: `/pages/artwork-detail/index?id=${item.id}`,
    imageUrl: resolveAssetUrl(item.cover_url || item.display_url),
  }
})

async function loadFeatured() {
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getArtworks({ page: 1, page_size: 4 })
    featured.value = result.items
    await loadFeaturedInteractions(result.items)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '推荐作品加载失败'
  } finally {
    loading.value = false
  }
}

onShow(() => {
  void loadFeatured()
})
</script>

<template>
  <view class="page home-page">
    <view class="intro-panel">
      <text class="eyebrow">ART MINIAPP</text>
      <text class="title">艺术作品浏览与收藏小程序</text>
      <text class="subtitle">
        汇集精选艺术作品，支持作品浏览、收藏和个人中心管理。用更完整的图文信息发现值得驻足的作品。
      </text>
      <button class="primary-button" @tap="openList">全部作品</button>
    </view>

    <view class="section-header">
      <text>推荐作品</text>
      <text class="section-action" @tap="openList">全部</text>
    </view>

    <view v-if="loading" class="state-box">正在加载推荐作品...</view>
    <view v-else-if="errorMessage" class="state-box error-state" @tap="loadFeatured">
      {{ errorMessage }}，点击重试
    </view>
    <view v-else-if="!hasFeatured" class="state-box">暂无推荐作品</view>

    <view v-else class="artwork-list">
      <view v-for="item in featured" :key="item.id" class="artwork-card">
        <image
          v-if="item.cover_url || item.display_url"
          class="cover"
          mode="aspectFill"
          :src="resolveAssetUrl(item.cover_url || item.display_url)"
          @tap.stop="openImagePreview(item)"
        />
        <view v-else class="cover empty-cover" @tap.stop="openImagePreview(item)">暂无图片</view>

        <view class="card-content" @tap="openDetail(item.id)">
          <view class="card-header">
            <view class="title-group">
              <text class="card-title">{{ item.title }}</text>
              <text class="card-author">作者：{{ item.artist_name || '未知作者' }}</text>
            </view>
            <view class="tag-group">
              <text class="tag">{{ item.category_name || '未分类' }}</text>
              <text class="tag">{{ item.creation_year || '年份未知' }}</text>
            </view>
          </view>

          <text class="description">{{ item.description || '暂无作品描述' }}</text>

          <view class="card-actions">
            <button
              class="icon-action"
              :class="{ active: getInteractionState(item).is_liked }"
              :disabled="actionLoading"
              @tap.stop="toggleLike(item)"
            >
              赞 {{ getInteractionState(item).like_count || 0 }}
            </button>
            <button
              class="icon-action"
              :class="{ active: getInteractionState(item).is_favorited }"
              :disabled="actionLoading"
              @tap.stop="toggleFavorite(item)"
            >
              {{ getInteractionState(item).is_favorited ? '已藏' : '收藏' }}
            </button>
            <button class="icon-action" open-type="share" @tap.stop="prepareShare(item)">转发</button>
          </view>
        </view>
      </view>
    </view>

    <view v-if="previewImageUrl" class="image-preview-mask" @tap="closeImagePreview">
      <image class="preview-image" mode="aspectFit" :src="previewImageUrl" @tap.stop />
      <view class="preview-close" @tap.stop="closeImagePreview">×</view>
    </view>
  </view>
</template>

<style scoped>
.home-page {
  background:
    linear-gradient(180deg, rgba(124, 79, 43, 0.12), rgba(247, 244, 238, 0) 360rpx),
    #f7f4ee;
}

.intro-panel {
  position: relative;
  overflow: hidden;
  padding: 52rpx 40rpx;
  color: #fff;
  background:
    linear-gradient(135deg, rgba(22, 31, 44, 0.92), rgba(82, 55, 37, 0.86)),
    #18212f;
  border-radius: 18rpx;
  box-shadow: 0 22rpx 48rpx rgba(31, 41, 51, 0.16);
}

.intro-panel::after {
  position: absolute;
  right: -96rpx;
  bottom: -132rpx;
  width: 320rpx;
  height: 320rpx;
  background: rgba(201, 145, 75, 0.24);
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  border-radius: 50%;
  content: "";
}

.eyebrow,
.subtitle,
.card-title,
.card-author,
.description {
  display: block;
}

.eyebrow {
  position: relative;
  z-index: 1;
  color: #e8cfaa;
  font-size: 22rpx;
  font-weight: 700;
}

.title {
  position: relative;
  z-index: 1;
  display: block;
  margin-top: 16rpx;
  font-size: 48rpx;
  font-weight: 700;
  line-height: 1.25;
}

.subtitle {
  position: relative;
  z-index: 1;
  margin-top: 12rpx;
  color: rgba(255, 255, 255, 0.78);
  font-size: 28rpx;
  line-height: 1.6;
}

.primary-button {
  position: relative;
  z-index: 1;
  margin: 32rpx 0 0;
  width: 240rpx;
  color: #fff;
  font-weight: 700;
  background: #bd7a36;
  border-radius: 8rpx;
  box-shadow: 0 12rpx 24rpx rgba(106, 66, 27, 0.24);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 36rpx 0 20rpx;
  font-size: 34rpx;
  font-weight: 700;
}

.section-action {
  color: #9a632e;
  font-size: 26rpx;
  font-weight: 500;
}

.state-box {
  padding: 44rpx 28rpx;
  color: #667085;
  text-align: center;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 12rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.error-state {
  color: #b42318;
}

.artwork-list {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.artwork-card {
  overflow: hidden;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 12rpx;
  box-shadow: 0 16rpx 36rpx rgba(31, 41, 51, 0.08);
}

.cover {
  width: 100%;
  height: 360rpx;
  background: #e4d7c5;
}

.empty-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 26rpx;
}

.card-content {
  padding: 24rpx;
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}

.title-group {
  flex: 1;
  min-width: 0;
}

.card-title {
  overflow: hidden;
  color: #18212f;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-author {
  margin-top: 8rpx;
  color: #667085;
  font-size: 24rpx;
}

.tag-group {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
  max-width: 220rpx;
}

.tag {
  max-width: 220rpx;
  padding: 6rpx 14rpx;
  overflow: hidden;
  color: #9a632e;
  font-size: 22rpx;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: #fff6e8;
  border: 1rpx solid #f0d9b8;
  border-radius: 999rpx;
}

.description {
  margin-top: 24rpx;
  color: #344054;
  font-size: 27rpx;
  line-height: 1.65;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 24rpx;
}

.icon-action {
  margin: 0;
  min-width: 104rpx;
  height: 56rpx;
  padding: 0 18rpx;
  color: #475467;
  font-size: 22rpx;
  line-height: 56rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.icon-action::after {
  border: 0;
}

.icon-action.active {
  color: #fff;
  font-weight: 700;
  background: #bd7a36;
  border-color: #bd7a36;
}

.image-preview-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 99;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.88);
}

.preview-image {
  width: 100%;
  height: 78vh;
}

.preview-close {
  position: fixed;
  bottom: 96rpx;
  left: 50%;
  width: 72rpx;
  height: 72rpx;
  color: #fff;
  font-size: 52rpx;
  line-height: 68rpx;
  text-align: center;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(255, 255, 255, 0.42);
  border-radius: 50%;
  transform: translateX(-50%);
}
</style>
