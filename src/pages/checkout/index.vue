<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

import { formatPrice, getCartItems, type CartItem } from '../../services/cart'
import { checkoutOrder } from '../../services/orders'
import { getToken, resolveAssetUrl } from '../../services/request'

const items = ref<CartItem[]>([])
const loading = ref(false)
const submitting = ref(false)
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
  try {
    const result = await getCartItems()
    items.value = result.items
    if (!result.items.length) {
      uni.showToast({ title: '购物车为空', icon: 'none' })
    }
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '订单确认加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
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
    uni.showToast({ title: '下单成功', icon: 'success' })
    uni.redirectTo({ url: `/pages/order-detail/index?id=${order.id}` })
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

    <template v-else>
      <view class="form-panel">
        <text class="panel-title">收货信息</text>
        <input v-model="contactName" class="form-input" placeholder="收货人姓名" />
        <input v-model="contactPhone" class="form-input" type="number" maxlength="11" placeholder="手机号" />
        <textarea v-model="shippingAddress" class="form-textarea" maxlength="300" placeholder="详细收货地址" />
        <textarea v-model="remark" class="form-textarea remark" maxlength="500" placeholder="订单备注（选填）" />
      </view>

      <view class="order-panel">
        <view class="panel-header">
          <text class="panel-title">作品清单</text>
          <text class="panel-meta">{{ totalQuantity }} 件</text>
        </view>
        <view v-if="!hasItems" class="empty-text">购物车为空，请先选择作品。</view>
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
          <text class="submit-label">合计</text>
          <text class="submit-price">{{ formatPrice(totalAmount) }}</text>
        </view>
        <button class="submit-button" :disabled="submitting || !hasItems" @tap="submitOrder">
          {{ submitting ? '提交中...' : '提交订单' }}
        </button>
      </view>
    </template>
  </view>
</template>

<style scoped>
.checkout-page {
  padding-bottom: 164rpx;
}

.state-panel,
.form-panel,
.order-panel {
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.state-panel {
  padding: 48rpx 24rpx;
  color: #667085;
  text-align: center;
}

.form-panel,
.order-panel {
  padding: 28rpx;
}

.order-panel {
  margin-top: 24rpx;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title,
.panel-meta,
.item-title,
.item-meta,
.item-price,
.submit-label,
.submit-price {
  display: block;
}

.panel-title {
  color: #18212f;
  font-size: 32rpx;
  font-weight: 700;
}

.panel-meta {
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 600;
}

.form-input,
.form-textarea {
  box-sizing: border-box;
  width: 100%;
  margin-top: 18rpx;
  padding: 0 24rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.form-input {
  height: 78rpx;
}

.form-textarea {
  height: 148rpx;
  padding-top: 20rpx;
  line-height: 1.5;
}

.remark {
  height: 112rpx;
}

.empty-text {
  padding: 36rpx 0 12rpx;
  color: #667085;
  text-align: center;
}

.checkout-item {
  display: flex;
  gap: 18rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #efe5d8;
}

.checkout-item:last-child {
  border-bottom: 0;
}

.cover {
  flex: 0 0 116rpx;
  width: 116rpx;
  height: 116rpx;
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
  font-size: 28rpx;
  font-weight: 700;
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
  flex: 0 0 140rpx;
  color: #bd7a36;
  font-size: 26rpx;
  font-weight: 700;
  text-align: right;
}

.submit-bar {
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

.submit-label {
  color: #667085;
  font-size: 22rpx;
}

.submit-price {
  margin-top: 4rpx;
  color: #bd7a36;
  font-size: 32rpx;
  font-weight: 700;
}

.submit-button {
  margin: 0;
  width: 196rpx;
  color: #fff;
  font-weight: 700;
  background: #18212f;
  border-radius: 8rpx;
}
</style>
