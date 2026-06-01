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
    // 互动状态加载失败不影响作品详情展示，用户操作时再提示登录或重试。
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
      <view class="media-shell">
        <video
          v-if="artwork.display_type === 'video' && displayUrl"
          class="media-preview"
          :src="displayUrl"
          controls
          object-fit="contain"
        />
        <image v-else-if="displayUrl" class="media-preview" mode="aspectFit" :src="displayUrl" />
        <view v-else class="media-preview empty-media">暂无展示资源</view>
      </view>

      <view class="content">
        <view class="headline-card">
          <view class="title-row">
            <view class="title-main">
              <text class="eyebrow">{{ artwork.category_name || '艺术作品' }}</text>
              <text class="title">{{ artwork.title }}</text>
              <text class="artist-name">{{ artwork.artist_name }}</text>
            </view>
            <view class="price-pill">
              <text class="price-label">售价</text>
              <text class="price-text">{{ formatPrice(getArtworkPrice(artwork)) }}</text>
            </view>
          </view>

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
          </view>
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

      <view class="purchase-bar">
        <view>
          <text class="purchase-label">当前价格</text>
          <text class="purchase-price">{{ formatPrice(getArtworkPrice(artwork)) }}</text>
        </view>
        <button class="cart-action" @tap="handleAddCart">加入购物车</button>
      </view>
    </template>
  </view>
</template>

<style scoped>
.detail-page {
  min-height: 100vh;
  padding-bottom: 156rpx;
  background:
    linear-gradient(180deg, #efe5d8 0, #f7f4ee 460rpx),
    #f7f4ee;
}

.state-box {
  margin: 32rpx;
  padding: 56rpx 28rpx;
  color: #667085;
  text-align: center;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
  box-shadow: 0 18rpx 40rpx rgba(31, 41, 51, 0.08);
}

.error-state {
  color: #b42318;
}

.media-shell {
  padding: 24rpx 24rpx 0;
  background: #161d29;
}

.media-preview {
  display: block;
  width: 100%;
  height: 640rpx;
  background: #101722;
  border-radius: 8rpx;
}

.empty-media {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #d8c7b2;
  font-size: 28rpx;
}

.content {
  padding: 24rpx 28rpx 32rpx;
}

.headline-card,
.meta-panel,
.section {
  background: #fff;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 16rpx 38rpx rgba(31, 41, 51, 0.08);
}

.headline-card {
  padding: 28rpx;
}

.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
}

.title-main {
  flex: 1;
  min-width: 0;
}

.eyebrow,
.title,
.artist-name,
.price-label,
.price-text,
.meta-label,
.meta-value,
.section-title,
.description,
.purchase-label,
.purchase-price {
  display: block;
}

.eyebrow {
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 700;
}

.title {
  margin-top: 10rpx;
  color: #18212f;
  font-size: 44rpx;
  font-weight: 800;
  line-height: 1.28;
}

.artist-name {
  margin-top: 12rpx;
  color: #667085;
  font-size: 26rpx;
}

.price-pill {
  flex: 0 0 204rpx;
  box-sizing: border-box;
  padding: 16rpx 18rpx;
  text-align: right;
  background: #fff7ed;
  border: 1rpx solid #f1d4b2;
  border-radius: 8rpx;
}

.price-label {
  color: #9a632e;
  font-size: 22rpx;
}

.price-text {
  margin-top: 6rpx;
  color: #bd5f22;
  font-size: 30rpx;
  font-weight: 800;
}

.action-bar {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  margin-top: 26rpx;
}

.action-button {
  margin: 0;
  height: 74rpx;
  color: #344054;
  font-size: 26rpx;
  line-height: 74rpx;
  background: #f8f4ef;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
}

.action-button.active {
  color: #fff;
  font-weight: 700;
  background: #bd7a36;
  border-color: #bd7a36;
}

.meta-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rpx;
  margin-top: 22rpx;
  overflow: hidden;
  background: #eadfce;
}

.meta-row {
  min-width: 0;
  padding: 22rpx 20rpx;
  background: #fffaf4;
}

.meta-label {
  color: #8a8175;
  font-size: 23rpx;
}

.meta-value {
  overflow: hidden;
  margin-top: 8rpx;
  color: #18212f;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section {
  margin-top: 22rpx;
  padding: 28rpx;
}

.section-title {
  color: #18212f;
  font-size: 31rpx;
  font-weight: 800;
}

.description {
  margin-top: 16rpx;
  color: #344054;
  font-size: 28rpx;
  line-height: 1.75;
}

.purchase-bar {
  position: fixed;
  right: 24rpx;
  bottom: 28rpx;
  left: 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 20rpx;
  background: rgba(255, 255, 255, 0.96);
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 18rpx 48rpx rgba(31, 41, 51, 0.2);
}

.purchase-label {
  color: #667085;
  font-size: 22rpx;
}

.purchase-price {
  margin-top: 4rpx;
  color: #bd5f22;
  font-size: 32rpx;
  font-weight: 800;
}

.cart-action {
  flex: 0 0 240rpx;
  margin: 0;
  height: 78rpx;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 78rpx;
  background: #18212f;
  border-radius: 8rpx;
}
</style>
