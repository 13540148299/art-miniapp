<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { ref } from 'vue'

import { formatPrice } from '../../services/cart'
import {
  cancelOrder,
  completeOrder,
  formatDateTime,
  getOrder,
  type Order,
  type OrderItem,
} from '../../services/orders'
import { isPaymentCancelledError, submitOrderPayment } from '../../services/payment'
import { resolveAssetUrl } from '../../services/request'

const orderId = ref('')
const order = ref<Order | null>(null)
const loading = ref(false)
const actionLoading = ref(false)
const errorMessage = ref('')

async function loadOrder() {
  if (!orderId.value) {
    errorMessage.value = '缺少订单 ID'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    order.value = await getOrder(orderId.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '订单详情加载失败'
  } finally {
    loading.value = false
  }
}

function openArtwork(item: OrderItem) {
  uni.navigateTo({ url: `/pages/artwork-detail/index?id=${item.artwork_id}` })
}

function refreshOrder(nextOrder: Order) {
  order.value = nextOrder
}

function confirmCancel() {
  if (!order.value || actionLoading.value) {
    return
  }
  uni.showModal({
    title: '取消订单',
    content: '确定取消该订单吗？库存会自动返还。',
    success: (result) => {
      if (result.confirm) {
        void runAction(() => cancelOrder(order.value?.id || orderId.value), '订单已取消')
      }
    },
  })
}

async function runAction(action: () => Promise<Order>, successText: string) {
  actionLoading.value = true
  try {
    refreshOrder(await action())
    uni.showToast({ title: successText, icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error instanceof Error ? error.message : '操作失败', icon: 'none' })
  } finally {
    actionLoading.value = false
  }
}

async function handlePay() {
  if (!order.value || actionLoading.value) {
    return
  }
  actionLoading.value = true
  try {
    refreshOrder(await submitOrderPayment(order.value))
    uni.showToast({ title: '支付成功', icon: 'success' })
  } catch (error) {
    if (!isPaymentCancelledError(error)) {
      uni.showToast({ title: error instanceof Error ? error.message : '支付失败', icon: 'none' })
    }
  } finally {
    actionLoading.value = false
  }
}

onLoad((query) => {
  orderId.value = String(query?.id ?? '')
  void loadOrder()
})
</script>

<template>
  <view class="page detail-page">
    <view v-if="loading" class="state-panel">正在加载订单详情...</view>
    <view v-else-if="errorMessage" class="state-panel error-state" @tap="loadOrder">
      {{ errorMessage }}，点击重试
    </view>

    <template v-else-if="order">
      <view class="summary-panel">
        <view>
          <text class="status-text">{{ order.status_text }}</text>
          <text class="order-no">订单号 {{ order.order_no }}</text>
        </view>
        <text class="amount-text">{{ formatPrice(order.total_amount) }}</text>
      </view>

      <view class="info-panel">
        <text class="panel-title">收货信息</text>
        <view class="info-row">
          <text class="info-label">收货人</text>
          <text class="info-value">{{ order.contact_name }} {{ order.contact_phone }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">地址</text>
          <text class="info-value">{{ order.shipping_address }}</text>
        </view>
        <view v-if="order.remark" class="info-row">
          <text class="info-label">备注</text>
          <text class="info-value">{{ order.remark }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">下单时间</text>
          <text class="info-value">{{ formatDateTime(order.created_at) }}</text>
        </view>
      </view>

      <view class="items-panel">
        <text class="panel-title">作品清单</text>
        <view v-for="item in order.items" :key="item.id" class="order-item" @tap="openArtwork(item)">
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

      <view v-if="order.status === 'pending_payment' || order.status === 'paid'" class="action-bar">
        <button
          v-if="order.status === 'pending_payment'"
          class="secondary-button"
          :disabled="actionLoading"
          @tap="confirmCancel"
        >
          取消订单
        </button>
        <button
          v-if="order.status === 'pending_payment'"
          class="primary-button"
          :disabled="actionLoading"
          @tap="handlePay"
        >
          {{ actionLoading ? '处理中...' : '去支付' }}
        </button>
        <button
          v-if="order.status === 'paid'"
          class="primary-button full-button"
          :disabled="actionLoading"
          @tap="runAction(() => completeOrder(order?.id || orderId), '已确认收货')"
        >
          确认收货
        </button>
      </view>
    </template>
  </view>
</template>

<style scoped>
.detail-page {
  padding-bottom: 164rpx;
}

.state-panel,
.summary-panel,
.info-panel,
.items-panel {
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

.error-state {
  color: #b42318;
}

.summary-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 30rpx 28rpx;
}

.info-panel,
.items-panel {
  margin-top: 24rpx;
  padding: 28rpx;
}

.status-text,
.order-no,
.amount-text,
.panel-title,
.info-label,
.info-value,
.item-title,
.item-meta,
.item-price {
  display: block;
}

.status-text {
  color: #18212f;
  font-size: 38rpx;
  font-weight: 700;
}

.order-no {
  margin-top: 10rpx;
  color: #667085;
  font-size: 24rpx;
}

.amount-text {
  color: #bd7a36;
  font-size: 34rpx;
  font-weight: 700;
}

.panel-title {
  margin-bottom: 14rpx;
  color: #18212f;
  font-size: 30rpx;
  font-weight: 700;
}

.info-row {
  display: flex;
  gap: 24rpx;
  padding: 14rpx 0;
  color: #344054;
  font-size: 26rpx;
}

.info-label {
  flex: 0 0 112rpx;
  color: #8a8175;
}

.info-value {
  flex: 1;
  min-width: 0;
  line-height: 1.5;
}

.order-item {
  display: flex;
  gap: 18rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #efe5d8;
}

.order-item:last-child {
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

.action-bar {
  position: fixed;
  right: 28rpx;
  bottom: 32rpx;
  left: 28rpx;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  padding: 18rpx 20rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 16rpx 42rpx rgba(31, 41, 51, 0.16);
}

.primary-button,
.secondary-button {
  margin: 0;
  color: #fff;
  font-weight: 700;
  border-radius: 8rpx;
}

.primary-button {
  background: #18212f;
}

.secondary-button {
  color: #b42318;
  background: #fff5f4;
}

.full-button {
  grid-column: 1 / span 2;
}
</style>
