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
    <view class="cart-hero">
      <view>
        <text class="hero-kicker">收藏中的购买清单</text>
        <text class="summary-title">购物车</text>
        <text class="summary-subtitle">共 {{ totalQuantity }} 件作品，合计 {{ formatPrice(totalAmount) }}</text>
      </view>
      <button v-if="hasItems" class="clear-button" @tap="handleClearCart">清空</button>
    </view>

    <view v-if="loading" class="empty-panel">
      <text class="empty-title">正在加载购物车...</text>
    </view>

    <view v-else-if="!hasItems" class="empty-panel">
      <view class="empty-mark">ART</view>
      <text class="empty-title">{{ getToken() ? '购物车还是空的' : '请先登录' }}</text>
      <text class="empty-text">
        {{ getToken() ? '可以在作品列表中挑选作品并加入购物车。' : '登录后可同步查看购物车作品。' }}
      </text>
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
            <view class="item-tags">
              <text class="stock-text">库存 {{ item.stock_count }}</text>
              <text class="quantity-chip">x{{ item.quantity }}</text>
            </view>
            <text class="price-text">{{ formatPrice(item.price ?? 0) }}</text>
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
      <view>
        <text class="checkout-label">待结算</text>
        <text class="checkout-text">{{ totalQuantity }} 件 · {{ formatPrice(totalAmount) }}</text>
      </view>
      <button class="checkout-button" @tap="handleCheckout">去结算</button>
    </view>
  </view>
</template>

<style scoped>
.cart-page {
  padding-bottom: 166rpx;
  background:
    linear-gradient(180deg, #efe5d8 0, #f7f4ee 360rpx),
    #f7f4ee;
}

.cart-hero,
.cart-card,
.empty-panel {
  background: #fff;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 16rpx 38rpx rgba(31, 41, 51, 0.08);
}

.cart-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 32rpx 28rpx;
  background:
    linear-gradient(135deg, rgba(24, 33, 47, 0.96), rgba(60, 69, 82, 0.94)),
    #18212f;
}

.hero-kicker,
.summary-title,
.summary-subtitle,
.empty-title,
.empty-text,
.item-title,
.item-meta,
.stock-text,
.price-text,
.checkout-label,
.checkout-text {
  display: block;
}

.hero-kicker {
  color: #d7b98e;
  font-size: 24rpx;
  font-weight: 700;
}

.summary-title {
  margin-top: 10rpx;
  color: #fff;
  font-size: 42rpx;
  font-weight: 800;
}

.summary-subtitle {
  margin-top: 8rpx;
  color: rgba(255, 255, 255, 0.72);
  font-size: 25rpx;
  line-height: 1.45;
}

.clear-button {
  flex: 0 0 112rpx;
  margin: 0;
  height: 60rpx;
  color: #fff;
  font-size: 24rpx;
  line-height: 60rpx;
  background: rgba(255, 255, 255, 0.14);
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  border-radius: 8rpx;
}

.empty-panel {
  margin-top: 24rpx;
  padding: 64rpx 34rpx;
  text-align: center;
}

.empty-mark {
  width: 108rpx;
  height: 108rpx;
  margin: 0 auto 24rpx;
  color: #bd7a36;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 108rpx;
  text-align: center;
  background: #fff7ed;
  border: 1rpx solid #f1d4b2;
  border-radius: 54rpx;
}

.empty-title {
  color: #18212f;
  font-size: 34rpx;
  font-weight: 800;
}

.empty-text {
  margin-top: 14rpx;
  color: #667085;
  font-size: 26rpx;
  line-height: 1.6;
}

.primary-button {
  margin-top: 32rpx;
  width: 220rpx;
  height: 76rpx;
  color: #fff;
  font-weight: 800;
  line-height: 76rpx;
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
  flex: 0 0 164rpx;
  width: 164rpx;
  height: 164rpx;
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
  padding-top: 4rpx;
}

.item-title {
  overflow: hidden;
  color: #18212f;
  font-size: 31rpx;
  font-weight: 800;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta {
  margin-top: 8rpx;
  color: #667085;
  font-size: 25rpx;
}

.item-tags {
  display: flex;
  gap: 12rpx;
  margin-top: 14rpx;
}

.stock-text,
.quantity-chip {
  padding: 6rpx 12rpx;
  color: #8a5a2a;
  font-size: 22rpx;
  background: #fff7ed;
  border: 1rpx solid #f1d4b2;
  border-radius: 8rpx;
}

.quantity-chip {
  color: #344054;
  background: #f7f4ee;
  border-color: #eadfce;
}

.price-text {
  margin-top: 14rpx;
  color: #bd5f22;
  font-size: 30rpx;
  font-weight: 800;
}

.cart-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid #f0e7dc;
}

.quantity-control {
  display: flex;
  align-items: center;
  height: 64rpx;
  overflow: hidden;
  background: #f8f4ef;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
}

.step-button {
  margin: 0;
  width: 70rpx;
  height: 64rpx;
  color: #18212f;
  font-size: 30rpx;
  line-height: 64rpx;
  background: transparent;
  border-radius: 0;
}

.quantity-text {
  width: 86rpx;
  color: #18212f;
  font-size: 28rpx;
  font-weight: 800;
  text-align: center;
}

.remove-button {
  margin: 0;
  width: 116rpx;
  height: 64rpx;
  color: #b42318;
  font-size: 24rpx;
  line-height: 64rpx;
  background: #fff5f4;
  border: 1rpx solid #ffd6d2;
  border-radius: 8rpx;
}

.checkout-bar {
  position: fixed;
  right: 24rpx;
  bottom: 28rpx;
  left: 24rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 18rpx 20rpx;
  background: rgba(255, 255, 255, 0.96);
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 18rpx 48rpx rgba(31, 41, 51, 0.2);
}

.checkout-label {
  color: #667085;
  font-size: 22rpx;
}

.checkout-text {
  margin-top: 4rpx;
  color: #18212f;
  font-size: 30rpx;
  font-weight: 800;
}

.checkout-button {
  flex: 0 0 202rpx;
  margin: 0;
  height: 78rpx;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 78rpx;
  background: #bd7a36;
  border-radius: 8rpx;
}
</style>
