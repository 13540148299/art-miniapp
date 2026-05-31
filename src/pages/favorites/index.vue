<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'

import type { Artwork } from '../../services/artworks'
import { getToken, resolveAssetUrl } from '../../services/request'
import { getFavorites } from '../../services/user'

const favorites = ref<Artwork[]>([])
const loading = ref(false)
const errorMessage = ref('')

function openDetail(id: number) {
  uni.navigateTo({ url: `/pages/artwork-detail/index?id=${id}` })
}

async function loadFavorites() {
  if (!getToken()) {
    favorites.value = []
    errorMessage.value = '请先登录后查看收藏'
    uni.stopPullDownRefresh()
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getFavorites()
    favorites.value = result.items
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '收藏列表加载失败'
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

onShow(() => {
  void loadFavorites()
})

onPullDownRefresh(() => {
  void loadFavorites()
})
</script>

<template>
  <view class="page">
    <view v-if="loading" class="state-box">正在加载收藏...</view>
    <view v-else-if="errorMessage" class="state-box error-state" @click="loadFavorites">
      {{ errorMessage }}
    </view>
    <view v-else-if="!favorites.length" class="state-box">暂无收藏作品</view>

    <view class="favorite-list">
      <view
        v-for="item in favorites"
        :key="item.id"
        class="favorite-card"
        @click="openDetail(item.id)"
      >
        <image
          v-if="item.cover_url || item.display_url"
          class="cover"
          mode="aspectFill"
          :src="resolveAssetUrl(item.cover_url || item.display_url)"
        />
        <view v-else class="cover empty-cover">暂无图片</view>
        <view class="card-main">
          <text class="title">{{ item.title }}</text>
          <text class="meta">{{ item.artist_name }}</text>
          <text class="submeta">
            {{ item.category_name || '未分类' }}
            <template v-if="item.creation_year"> · {{ item.creation_year }}</template>
          </text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.state-box {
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

.favorite-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.favorite-card {
  display: flex;
  gap: 20rpx;
  padding: 20rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 10rpx;
  box-shadow: 0 12rpx 30rpx rgba(31, 41, 51, 0.06);
}

.cover {
  flex: 0 0 156rpx;
  width: 156rpx;
  height: 156rpx;
  background: #e4d7c5;
  border-radius: 8rpx;
}

.empty-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 22rpx;
}

.card-main {
  min-width: 0;
  padding-top: 8rpx;
}

.title,
.meta,
.submeta {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title {
  color: #18212f;
  font-size: 30rpx;
  font-weight: 700;
}

.meta {
  margin-top: 12rpx;
  color: #667085;
  font-size: 24rpx;
}

.submeta {
  margin-top: 8rpx;
  color: #8a8175;
  font-size: 22rpx;
}
</style>
