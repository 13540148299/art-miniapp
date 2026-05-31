<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

import { getArtwork, type Artwork } from '../../services/artworks'
import { addToCart, formatPrice, getArtworkPrice, getStockText } from '../../services/cart'
import { getToken, resolveAssetUrl } from '../../services/request'
import {
  addFavorite,
  addLike,
  getInteraction,
  removeFavorite,
  removeLike,
  type Interaction,
} from '../../services/user'

const artworkId = ref('')
const artwork = ref<Artwork | null>(null)
const interaction = ref<Interaction | null>(null)
const loading = ref(false)
const actionLoading = ref(false)
const errorMessage = ref('')

const displayUrl = computed(() => resolveAssetUrl(artwork.value?.display_url || artwork.value?.cover_url))
const detailRows = computed(() => {
  if (!artwork.value) {
    return []
  }
  return [
    { label: '艺术家', value: artwork.value.artist_name },
    { label: '分类', value: artwork.value.category_name || '未分类' },
    { label: '年份', value: artwork.value.creation_year ? String(artwork.value.creation_year) : '未填写' },
    { label: '材质', value: artwork.value.material || '未填写' },
    { label: '库存', value: getStockText(artwork.value) },
  ]
})

async function loadDetail() {
  if (!artworkId.value) {
    errorMessage.value = '缺少作品 ID'
    return
  }

  loading.value = true
  errorMessage.value = ''
  try {
    artwork.value = await getArtwork(artworkId.value)
    interaction.value = {
      artwork_id: artwork.value.id,
      is_favorited: false,
      is_liked: false,
      like_count: artwork.value.like_count || 0,
    }
    if (getToken()) {
      await loadInteraction()
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '作品详情加载失败'
  } finally {
    loading.value = false
  }
}

async function loadInteraction() {
  if (!artwork.value) {
    return
  }
  try {
    interaction.value = await getInteraction(artwork.value.id)
  } catch (error) {
    // 互动状态失败不影响作品详情展示，用户操作时再提示登录或重试。
    console.warn('互动状态加载失败', error)
  }
}

function requireLogin() {
  if (getToken()) {
    return true
  }
  uni.showToast({ title: '请先登录', icon: 'none' })
  uni.switchTab({ url: '/pages/profile/index' })
  return false
}

async function toggleFavorite() {
  if (!artwork.value || !interaction.value || !requireLogin() || actionLoading.value) {
    return
  }
  actionLoading.value = true
  try {
    interaction.value = interaction.value.is_favorited
      ? await removeFavorite(artwork.value.id)
      : await addFavorite(artwork.value.id)
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '收藏操作失败',
      icon: 'none',
    })
  } finally {
    actionLoading.value = false
  }
}

async function toggleLike() {
  if (!artwork.value || !interaction.value || !requireLogin() || actionLoading.value) {
    return
  }
  actionLoading.value = true
  try {
    interaction.value = interaction.value.is_liked
      ? await removeLike(artwork.value.id)
      : await addLike(artwork.value.id)
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '点赞操作失败',
      icon: 'none',
    })
  } finally {
    actionLoading.value = false
  }
}

async function handleAddCart() {
  if (!artwork.value) {
    return
  }
  if (!requireLogin()) {
    return
  }
  try {
    await addToCart(artwork.value)
    uni.showToast({ title: '已加入购物车', icon: 'success' })
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '加入购物车失败',
      icon: 'none',
    })
  }
}

onLoad((query) => {
  artworkId.value = String(query?.id ?? '')
  void loadDetail()
})
</script>

<template>
  <view class="detail-page">
    <view v-if="loading" class="state-box">正在加载作品详情...</view>
    <view v-else-if="errorMessage" class="state-box error-state" @tap="loadDetail">
      {{ errorMessage }}，点击重试
    </view>

    <template v-else-if="artwork">
      <video
        v-if="artwork.display_type === 'video' && displayUrl"
        class="media-preview"
        :src="displayUrl"
        controls
        object-fit="contain"
      />
      <image v-else-if="displayUrl" class="media-preview" mode="aspectFit" :src="displayUrl" />
      <view v-else class="media-preview empty-media">暂无展示资源</view>

      <view class="content">
        <text class="title">{{ artwork.title }}</text>
        <text class="price-text">{{ formatPrice(getArtworkPrice(artwork)) }}</text>
        <view class="action-bar">
          <button
            class="action-button"
            :class="{ active: interaction?.is_favorited }"
            :disabled="actionLoading"
            @tap="toggleFavorite"
          >
            {{ interaction?.is_favorited ? '已收藏' : '收藏' }}
          </button>
          <button
            class="action-button"
            :class="{ active: interaction?.is_liked }"
            :disabled="actionLoading"
            @tap="toggleLike"
          >
            {{ interaction?.is_liked ? '已点赞' : '点赞' }} {{ interaction?.like_count || 0 }}
          </button>
          <button class="action-button cart-action" @tap="handleAddCart">加入购物车</button>
        </view>
        <view class="meta-panel">
          <view v-for="row in detailRows" :key="row.label" class="meta-row">
            <text class="meta-label">{{ row.label }}</text>
            <text class="meta-value">{{ row.value }}</text>
          </view>
        </view>

        <view class="section">
          <text class="section-title">作品介绍</text>
          <text class="description">{{ artwork.description || '暂无作品介绍' }}</text>
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.detail-page {
  min-height: 100vh;
  background: #f7f4ee;
}

.state-box {
  margin: 32rpx;
  padding: 48rpx 24rpx;
  color: #667085;
  text-align: center;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.error-state {
  color: #b42318;
}

.media-preview {
  width: 100%;
  height: 620rpx;
  background: #e4d7c5;
}

.empty-media {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 28rpx;
}

.content {
  margin: -24rpx 28rpx 0;
  padding: 32rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 18rpx 18rpx 0 0;
  box-shadow: 0 -8rpx 36rpx rgba(31, 41, 51, 0.08);
}

.title,
.description,
.section-title {
  display: block;
}

.title {
  color: #18212f;
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1.3;
}

.price-text {
  margin-top: 16rpx;
  color: #bd7a36;
  font-size: 36rpx;
  font-weight: 700;
}

.action-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  margin-top: 24rpx;
}

.action-button {
  height: 76rpx;
  color: #18212f;
  font-size: 26rpx;
  line-height: 76rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.action-button.active,
.cart-action {
  color: #fff;
  font-weight: 700;
  background: #bd7a36;
  border-color: #bd7a36;
}

.cart-action {
  grid-column: 1 / span 2;
  background: #18212f;
  border-color: #18212f;
}

.meta-panel {
  margin-top: 28rpx;
  padding: 8rpx 20rpx;
  background: #fffaf4;
  border: 1rpx solid #efe5d8;
  border-radius: 10rpx;
}

.meta-row {
  display: flex;
  gap: 24rpx;
  padding: 18rpx 0;
  color: #344054;
  font-size: 26rpx;
}

.meta-label {
  flex: 0 0 96rpx;
  color: #8a8175;
}

.meta-value {
  flex: 1;
  min-width: 0;
}

.section {
  margin-top: 32rpx;
}

.section-title {
  color: #18212f;
  font-size: 30rpx;
  font-weight: 700;
}

.description {
  margin-top: 16rpx;
  color: #344054;
  font-size: 28rpx;
  line-height: 1.7;
}
</style>
