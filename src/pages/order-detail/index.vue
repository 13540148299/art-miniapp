<script setup lang="ts">
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'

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

const statusHint = computed(() => {
  if (!order.value) {
    return ''
  }
  const hints: Record<string, string> = {
    pending_payment: '请尽快完成支付，作品库存将为你暂时锁定。',
    paid: '订单已支付，等待发货或线下履约确认。',
    completed: '订单已完成，感谢收藏。',
    cancelled: '订单已取消，库存已释放。',
  }
  return hints[order.value.status] || '订单状态已更新。'
})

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
        <view class="status-block">
          <text class="status-label">订单状态</text>
          <text class="status-text">{{ order.status_text }}</text>
          <text class="status-hint">{{ statusHint }}</text>
        </view>
        <view class="amount-block">
          <text class="amount-label">实付金额</text>
          <text class="amount-text">{{ formatPrice(order.total_amount) }}</text>
        </view>
      </view>

      <view class="info-panel">
        <text class="panel-title">订单信息</text>
        <view class="info-row">
          <text class="info-label">订单号</text>
          <text class="info-value">{{ order.order_no }}</text>
        </view>
        <view class="info-row">
          <text class="info-label">下单时间</text>
          <text class="info-value">{{ formatDateTime(order.created_at) }}</text>
        </view>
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
      </view>

      <view class="items-panel">
        <view class="panel-header">
          <text class="panel-title">作品清单</text>
          <text class="panel-meta">{{ order.total_quantity }} 件</text>
        </view>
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
  padding-bottom: 166rpx;
  background:
    linear-gradient(180deg, #efe5d8 0, #f7f4ee 360rpx),
    #f7f4ee;
}

.state-panel,
.summary-panel,
.info-panel,
.items-panel {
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

.summary-panel {
  display: flex;
  justify-content: space-between;
  gap: 22rpx;
  padding: 32rpx 28rpx;
  color: #fff;
  background:
    linear-gradient(135deg, rgba(24, 33, 47, 0.98), rgba(70, 57, 44, 0.94)),
    #18212f;
}

.status-block {
  flex: 1;
  min-width: 0;
}

.amount-block {
  flex: 0 0 218rpx;
  box-sizing: border-box;
  padding: 18rpx;
  text-align: right;
  background: rgba(255, 255, 255, 0.12);
  border: 1rpx solid rgba(255, 255, 255, 0.2);
  border-radius: 8rpx;
}

.status-label,
.status-text,
.status-hint,
.amount-label,
.amount-text,
.panel-title,
.panel-meta,
.info-label,
.info-value,
.item-title,
.item-meta,
.item-price {
  display: block;
}

.status-label,
.amount-label {
  color: #d7b98e;
  font-size: 23rpx;
  font-weight: 700;
}

.status-text {
  margin-top: 10rpx;
  font-size: 42rpx;
  font-weight: 800;
  line-height: 1.25;
}

.status-hint {
  margin-top: 12rpx;
  color: rgba(255, 255, 255, 0.72);
  font-size: 25rpx;
  line-height: 1.5;
}

.amount-text {
  margin-top: 8rpx;
  color: #fff;
  font-size: 32rpx;
  font-weight: 800;
}

.info-panel,
.items-panel {
  margin-top: 24rpx;
  padding: 28rpx;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.panel-title {
  margin-bottom: 14rpx;
  color: #18212f;
  font-size: 31rpx;
  font-weight: 800;
}

.panel-header .panel-title {
  margin-bottom: 0;
}

.panel-meta {
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 700;
}

.info-row {
  display: flex;
  gap: 24rpx;
  padding: 16rpx 0;
  color: #344054;
  font-size: 26rpx;
  border-top: 1rpx solid #f0e7dc;
}

.info-row:first-of-type {
  border-top: 0;
}

.info-label {
  flex: 0 0 116rpx;
  color: #8a8175;
}

.info-value {
  flex: 1;
  min-width: 0;
  line-height: 1.55;
  word-break: break-all;
}

.order-item {
  display: flex;
  gap: 18rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid #f0e7dc;
}

.order-item:last-child {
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

.action-bar {
  position: fixed;
  right: 24rpx;
  bottom: 28rpx;
  left: 24rpx;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  padding: 18rpx 20rpx;
  background: rgba(255, 255, 255, 0.96);
  border: 1rpx solid #eadfce;
  border-radius: 8rpx;
  box-shadow: 0 18rpx 48rpx rgba(31, 41, 51, 0.2);
}

.primary-button,
.secondary-button {
  margin: 0;
  height: 78rpx;
  font-weight: 800;
  line-height: 78rpx;
  border-radius: 8rpx;
}

.primary-button {
  color: #fff;
  background: #18212f;
}

.secondary-button {
  color: #b42318;
  background: #fff5f4;
  border: 1rpx solid #ffd6d2;
}

.full-button {
  grid-column: 1 / span 2;
}
</style>
