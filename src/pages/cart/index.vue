<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

import {
  clearCart,
  formatPrice,
  getCartItems,
  removeCartItem,
  updateCartQuantity,
  type CartItem,
} from '../../services/cart'
import { getToken, resolveAssetUrl } from '../../services/request'

const items = ref<CartItem[]>([])
const loading = ref(false)

const totalQuantity = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
const totalAmount = computed(() => items.value.reduce((total, item) => total + Number(item.price ?? 0) * item.quantity, 0))
const hasItems = computed(() => items.value.length > 0)

async function loadCart() {
  if (!getToken()) {
    items.value = []
    uni.stopPullDownRefresh()
    return
  }
  loading.value = true
  try {
    const result = await getCartItems()
    items.value = result.items
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '购物车加载失败',
      icon: 'none',
    })
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

function openArtworks() {
  uni.switchTab({ url: '/pages/artworks/index' })
}

function openDetail(item: CartItem) {
  uni.navigateTo({ url: `/pages/artwork-detail/index?id=${item.artwork_id}` })
}

async function decrease(item: CartItem) {
  if (item.quantity <= 1) {
    return
  }
  try {
    const result = await updateCartQuantity(item.artwork_id, item.quantity - 1)
    items.value = result.items
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '购物车更新失败', icon: 'none' })
  }
}

async function increase(item: CartItem) {
  if (item.quantity >= item.stock_count) {
    uni.showToast({ title: '已达到库存上限', icon: 'none' })
    return
  }
  try {
    const result = await updateCartQuantity(item.artwork_id, item.quantity + 1)
    items.value = result.items
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '购物车更新失败', icon: 'none' })
  }
}

async function removeItem(item: CartItem) {
  try {
    const result = await removeCartItem(item.artwork_id)
    items.value = result.items
    uni.showToast({ title: '已移除', icon: 'none' })
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '移除失败', icon: 'none' })
  }
}

function handleClearCart() {
  if (!items.value.length) {
    return
  }
  uni.showModal({
    title: '清空购物车',
    content: '确定清空购物车中的全部作品吗？',
    success: (result) => {
      if (result.confirm) {
        clearCart()
          .then((result) => {
            items.value = result.items
          })
          .catch((error) => {
            uni.showToast({ title: error instanceof Error ? error.message : '清空失败', icon: 'none' })
          })
      }
    },
  })
}

function handleCheckout() {
  if (!getToken()) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    uni.switchTab({ url: '/pages/profile/index' })
    return
  }
  uni.navigateTo({ url: '/pages/checkout/index' })
}

onShow(() => {
  void loadCart()
})

onPullDownRefresh(() => {
  void loadCart()
})
</script>

<template>
  <view class="page cart-page">
    <view class="cart-summary">
      <view>
        <text class="summary-title">购物车</text>
        <text class="summary-subtitle">共 {{ totalQuantity }} 件作品</text>
      </view>
      <button v-if="hasItems" class="clear-button" @tap="handleClearCart">清空</button>
    </view>

    <view v-if="loading" class="empty-panel">
      <text class="empty-title">正在加载购物车...</text>
    </view>

    <view v-else-if="!hasItems" class="empty-panel">
      <text class="empty-title">{{ getToken() ? '购物车还是空的' : '请先登录' }}</text>
      <text class="empty-text">{{ getToken() ? '可以在作品列表中挑选作品并加入购物车。' : '登录后可同步查看购物车作品。' }}</text>
      <button class="primary-button" @tap="openArtworks">去选作品</button>
    </view>

    <view v-else class="cart-list">
      <view v-for="item in items" :key="item.artwork_id" class="cart-card">
        <view class="cart-main" @tap="openDetail(item)">
          <image
            v-if="item.cover_url"
            class="cover"
            mode="aspectFill"
            :src="resolveAssetUrl(item.cover_url)"
          />
          <view v-else class="cover empty-cover">暂无图片</view>
          <view class="item-content">
            <text class="item-title">{{ item.title }}</text>
            <text class="item-meta">{{ item.artist_name }}</text>
            <text class="price-text">{{ formatPrice(item.price ?? 0) }}</text>
            <text class="stock-text">库存 {{ item.stock_count }}</text>
          </view>
        </view>

        <view class="cart-actions">
          <view class="quantity-control">
            <button class="step-button" @tap="decrease(item)">-</button>
            <text class="quantity-text">{{ item.quantity }}</text>
            <button class="step-button" @tap="increase(item)">+</button>
          </view>
          <button class="remove-button" @tap="removeItem(item)">移除</button>
        </view>
      </view>
    </view>

    <view v-if="hasItems" class="checkout-bar">
      <text class="checkout-text">合计 {{ totalQuantity }} 件 · {{ formatPrice(totalAmount) }}</text>
      <button class="checkout-button" @tap="handleCheckout">去结算</button>
    </view>
  </view>
</template>

<style scoped>
.cart-page {
  padding-bottom: 160rpx;
}

.cart-summary,
.cart-card,
.empty-panel {
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.cart-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx;
}

.summary-title,
.summary-subtitle,
.empty-title,
.empty-text,
.item-title,
.item-meta,
.stock-text {
  display: block;
}

.summary-title {
  color: #18212f;
  font-size: 36rpx;
  font-weight: 700;
}

.summary-subtitle {
  margin-top: 8rpx;
  color: #667085;
  font-size: 24rpx;
}

.clear-button {
  margin: 0;
  width: 112rpx;
  height: 60rpx;
  color: #b42318;
  font-size: 24rpx;
  line-height: 60rpx;
  background: #fff5f4;
  border-radius: 8rpx;
}

.empty-panel {
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.empty-title {
  color: #18212f;
  font-size: 34rpx;
  font-weight: 700;
}

.empty-text {
  margin-top: 12rpx;
  color: #667085;
  font-size: 26rpx;
  line-height: 1.6;
}

.primary-button {
  margin-top: 32rpx;
  width: 220rpx;
  color: #fff;
  font-weight: 700;
  background: #18212f;
  border-radius: 8rpx;
}

.cart-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 24rpx;
}

.cart-card {
  padding: 20rpx;
}

.cart-main {
  display: flex;
  gap: 20rpx;
}

.cover {
  flex: 0 0 148rpx;
  width: 148rpx;
  height: 148rpx;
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

.item-content {
  flex: 1;
  min-width: 0;
  padding-top: 6rpx;
}

.item-title {
  overflow: hidden;
  color: #18212f;
  font-size: 30rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  margin-top: 10rpx;
  color: #667085;
  font-size: 25rpx;
}

.price-text {
  margin-top: 10rpx;
  color: #bd7a36;
  font-size: 26rpx;
  font-weight: 700;
}

.stock-text {
  margin-top: 10rpx;
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 600;
}

.cart-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18rpx;
}

.quantity-control {
  display: flex;
  align-items: center;
  height: 62rpx;
  overflow: hidden;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.step-button {
  margin: 0;
  width: 68rpx;
  height: 62rpx;
  color: #18212f;
  line-height: 62rpx;
  background: #f7f4ee;
  border-radius: 0;
}

.quantity-text {
  width: 84rpx;
  color: #18212f;
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}

.remove-button {
  margin: 0;
  width: 112rpx;
  height: 62rpx;
  color: #b42318;
  font-size: 24rpx;
  line-height: 62rpx;
  background: #fff5f4;
  border-radius: 8rpx;
}

.checkout-bar {
  position: fixed;
  right: 28rpx;
  bottom: 32rpx;
  left: 28rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 20rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 16rpx 42rpx rgba(31, 41, 51, 0.16);
}

.checkout-text {
  color: #18212f;
  font-size: 28rpx;
  font-weight: 700;
}

.checkout-button {
  margin: 0;
  width: 180rpx;
  color: #fff;
  font-weight: 700;
  background: #bd7a36;
  border-radius: 8rpx;
}
</style>
