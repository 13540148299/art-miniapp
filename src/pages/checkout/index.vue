<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

import { formatPrice, getCartItems, type CartItem } from '../../services/cart'
import { checkoutOrder } from '../../services/orders'
import { isPaymentCancelledError, submitOrderPayment } from '../../services/payment'
import { getToken, resolveAssetUrl } from '../../services/request'

const items = ref<CartItem[]>([])
const loading = ref(true)
const submitting = ref(false)
const errorMessage = ref('')
const contactName = ref('')
const contactPhone = ref('')
const shippingAddress = ref('')
const remark = ref('')

const totalQuantity = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
const totalAmount = computed(() => items.value.reduce((total, item) => total + Number(item.price ?? 0) * item.quantity, 0))
const hasItems = computed(() => items.value.length > 0)

async function loadCart() {
  if (!getToken()) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    uni.switchTab({ url: '/pages/profile/index' })
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getCartItems()
    items.value = result.items
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '订单确认加载失败'
  } finally {
    loading.value = false
  }
}

function openArtworks() {
  uni.switchTab({ url: '/pages/artworks/index' })
}

function validateForm() {
  if (!contactName.value.trim()) {
    uni.showToast({ title: '请填写收货人', icon: 'none' })
    return false
  }
  if (!/^1[3-9]\d{9}$/.test(contactPhone.value.trim())) {
    uni.showToast({ title: '请填写正确手机号', icon: 'none' })
    return false
  }
  if (!shippingAddress.value.trim()) {
    uni.showToast({ title: '请填写收货地址', icon: 'none' })
    return false
  }
  return true
}

async function submitOrder() {
  if (submitting.value || !hasItems.value || !validateForm()) {
    return
  }
  submitting.value = true
  try {
    const order = await checkoutOrder({
      contact_name: contactName.value.trim(),
      contact_phone: contactPhone.value.trim(),
      shipping_address: shippingAddress.value.trim(),
      remark: remark.value.trim() || null,
    })
    try {
      const paidOrder = await submitOrderPayment(order)
      uni.showToast({ title: '支付成功', icon: 'success' })
      uni.redirectTo({ url: `/pages/order-detail/index?id=${paidOrder.id}` })
    } catch (paymentError) {
      if (!isPaymentCancelledError(paymentError)) {
        uni.showToast({ title: paymentError instanceof Error ? paymentError.message : '支付失败', icon: 'none' })
      }
      uni.redirectTo({ url: `/pages/order-detail/index?id=${order.id}` })
    }
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '下单失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad(() => {
  void loadCart()
})
</script>

<template>
  <view class="page checkout-page">
    <view v-if="loading" class="state-panel">正在加载订单信息...</view>
    <view v-else-if="errorMessage" class="state-panel error-state" @tap="loadCart">
      {{ errorMessage }}，点击重试
    </view>

    <view v-else class="checkout-content">
      <view class="checkout-hero">
        <view>
          <text class="hero-kicker">确认并支付</text>
          <text class="hero-title">{{ formatPrice(totalAmount) }}</text>
          <text class="hero-subtitle">共 {{ totalQuantity }} 件作品，请确认收货信息后提交订单。</text>
        </view>
      </view>

      <view class="form-panel">
        <view class="panel-header">
          <text class="panel-title">收货信息</text>
          <text class="panel-meta">必填</text>
        </view>
        <view class="field-block">
          <text class="field-label">收货人</text>
          <input v-model="contactName" class="form-input" placeholder="请输入收货人姓名" />
        </view>
        <view class="field-block">
          <text class="field-label">手机号</text>
          <input v-model="contactPhone" class="form-input" type="number" maxlength="11" placeholder="请输入手机号" />
        </view>
        <view class="field-block">
          <text class="field-label">详细地址</text>
          <textarea v-model="shippingAddress" class="form-textarea" maxlength="300" placeholder="请输入详细收货地址" />
        </view>
        <view class="field-block">
          <text class="field-label">订单备注</text>
          <textarea v-model="remark" class="form-textarea remark" maxlength="500" placeholder="可填写装裱、配送等备注" />
        </view>
      </view>

      <view class="order-panel">
        <view class="panel-header">
          <text class="panel-title">作品清单</text>
          <text class="panel-meta">{{ totalQuantity }} 件</text>
        </view>
        <view v-if="!hasItems" class="empty-box">
          <text class="empty-title">购物车为空</text>
          <text class="empty-text">请先选择作品，再回来提交订单。</text>
          <button class="empty-button" @tap="openArtworks">去选作品</button>
        </view>
        <view v-for="item in items" :key="item.artwork_id" class="checkout-item">
          <image v-if="item.cover_url" class="cover" mode="aspectFill" :src="resolveAssetUrl(item.cover_url)" />
          <view v-else class="cover empty-cover">暂无图片</view>
          <view class="item-main">
            <text class="item-title">{{ item.title }}</text>
            <text class="item-meta">{{ item.artist_name }}</text>
            <text class="item-price">{{ formatPrice(item.price) }} x {{ item.quantity }}</text>
          </view>
          <text class="subtotal">{{ formatPrice(item.subtotal) }}</text>
        </view>
      </view>

      <view class="submit-bar">
        <view>
          <text class="submit-label">应付金额</text>
          <text class="submit-price">{{ formatPrice(totalAmount) }}</text>
        </view>
        <button class="submit-button" :disabled="submitting || !hasItems" @tap="submitOrder">
          {{ submitting ? '提交中...' : '提交并支付' }}
        </button>
      </view>
    </view>
  </view>
</template>

<style scoped>
.checkout-page {
  padding-bottom: 166rpx;
  background:
    linear-gradient(180deg, #efe5d8 0, #f7f4ee 360rpx),
    #f7f4ee;
}

.state-panel,
.form-panel,
.order-panel,
.checkout-hero {
  background: #fff;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 16rpx 38rpx rgba(31, 41, 51, 0.08);
}

.state-panel {
  padding: 56rpx 28rpx;
  color: #667085;
  text-align: center;
}

.error-state {
  color: #b42318;
}

.checkout-hero {
  padding: 32rpx 28rpx;
  color: #fff;
  background:
    linear-gradient(135deg, rgba(24, 33, 47, 0.98), rgba(74, 57, 39, 0.94)),
    #18212f;
}

.hero-kicker,
.hero-title,
.hero-subtitle,
.panel-title,
.panel-meta,
.field-label,
.item-title,
.item-meta,
.item-price,
.submit-label,
.submit-price {
  display: block;
}

.hero-kicker {
  color: #d7b98e;
  font-size: 24rpx;
  font-weight: 700;
}

.hero-title {
  margin-top: 10rpx;
  font-size: 44rpx;
  font-weight: 800;
}

.hero-subtitle {
  margin-top: 10rpx;
  color: rgba(255, 255, 255, 0.72);
  font-size: 25rpx;
  line-height: 1.5;
}

.form-panel,
.order-panel {
  margin-top: 24rpx;
  padding: 28rpx;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  color: #18212f;
  font-size: 31rpx;
  font-weight: 800;
}

.panel-meta {
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 700;
}

.field-block {
  margin-top: 22rpx;
}

.field-label {
  margin-bottom: 10rpx;
  color: #667085;
  font-size: 24rpx;
  font-weight: 700;
}

.form-input,
.form-textarea {
  box-sizing: border-box;
  width: 100%;
  padding: 0 24rpx;
  color: #18212f;
  font-size: 27rpx;
  background: #f8f4ef;
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
}

.form-input {
  height: 80rpx;
}

.form-textarea {
  height: 150rpx;
  padding-top: 20rpx;
  line-height: 1.55;
}

.remark {
  height: 112rpx;
}

.empty-box {
  padding: 42rpx 0 12rpx;
  text-align: center;
}

.empty-title,
.empty-text {
  display: block;
}

.empty-title {
  color: #18212f;
  font-size: 30rpx;
  font-weight: 800;
}

.empty-text {
  margin-top: 10rpx;
  color: #667085;
  font-size: 24rpx;
  text-align: center;
}

.empty-button {
  margin-top: 24rpx;
  width: 180rpx;
  height: 68rpx;
  color: #fff;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 68rpx;
  background: #18212f;
  border-radius: 8rpx;
}

.checkout-item {
  display: flex;
  gap: 18rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #f0e7dc;
}

.checkout-item:last-child {
  border-bottom: 0;
}

.cover {
  flex: 0 0 124rpx;
  width: 124rpx;
  height: 124rpx;
  background: #e4d7c5;
  border-radius: 8rpx;
}

.empty-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 20rpx;
}

.item-main {
  flex: 1;
  min-width: 0;
}

.item-title {
  overflow: hidden;
  color: #18212f;
  font-size: 29rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-meta,
.item-price {
  margin-top: 8rpx;
  color: #667085;
  font-size: 24rpx;
}

.subtotal {
  flex: 0 0 146rpx;
  color: #bd5f22;
  font-size: 26rpx;
  font-weight: 800;
  text-align: right;
}

.submit-bar {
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

.submit-label {
  color: #667085;
  font-size: 22rpx;
}

.submit-price {
  margin-top: 4rpx;
  color: #bd5f22;
  font-size: 32rpx;
  font-weight: 800;
}

.submit-button {
  flex: 0 0 226rpx;
  margin: 0;
  height: 78rpx;
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 78rpx;
  background: #18212f;
  border-radius: 8rpx;
}

.submit-button[disabled] {
  color: rgba(255, 255, 255, 0.74);
  background: #8a8175;
}
</style>
