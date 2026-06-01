<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { ref } from 'vue'

import { formatPrice } from '../../services/cart'
import { formatDateTime, getOrders, type Order, type OrderStatus } from '../../services/orders'
import { isPaymentCancelledError, submitOrderPayment } from '../../services/payment'
import { getToken, resolveAssetUrl } from '../../services/request'

const tabs: Array<{ label: string; value: OrderStatus | '' }> = [
  { label: '全部', value: '' },
  { label: '待付款', value: 'pending_payment' },
  { label: '待收货', value: 'paid' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
]

const orders = ref<Order[]>([])
const activeStatus = ref<OrderStatus | ''>('')
const loading = ref(false)
const errorMessage = ref('')
const payingOrderId = ref<number | null>(null)

async function loadOrders() {
  if (!getToken()) {
    orders.value = []
    uni.stopPullDownRefresh()
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getOrders({ status: activeStatus.value, page: 1, page_size: 50 })
    orders.value = result.items
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '订单加载失败'
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

function switchTab(status: OrderStatus | '') {
  if (activeStatus.value === status) {
    return
  }
  activeStatus.value = status
  void loadOrders()
}

function openDetail(order: Order) {
  uni.navigateTo({ url: `/pages/order-detail/index?id=${order.id}` })
}

function openArtworks() {
  uni.switchTab({ url: '/pages/artworks/index' })
}

async function handlePay(order: Order) {
  if (payingOrderId.value !== null) {
    return
  }
  payingOrderId.value = order.id
  try {
    const paidOrder = await submitOrderPayment(order)
    orders.value =
      activeStatus.value === 'pending_payment'
        ? orders.value.filter((item) => item.id !== paidOrder.id)
        : orders.value.map((item) => (item.id === paidOrder.id ? paidOrder : item))
    uni.showToast({ title: '支付成功', icon: 'success' })
  } catch (error) {
    if (!isPaymentCancelledError(error)) {
      uni.showToast({ title: error instanceof Error ? error.message : '支付失败', icon: 'none' })
    }
  } finally {
    payingOrderId.value = null
  }
}

onShow(() => {
  void loadOrders()
})

onPullDownRefresh(() => {
  void loadOrders()
})
</script>

<template>
  <view class="page orders-page">
    <view class="tabs">
      <button
        v-for="tab in tabs"
        :key="tab.label"
        class="tab-button"
        :class="{ active: activeStatus === tab.value }"
        @tap="switchTab(tab.value)"
      >
        {{ tab.label }}
      </button>
    </view>

    <view v-if="loading" class="state-panel">正在加载订单...</view>
    <view v-else-if="errorMessage" class="state-panel error-state" @tap="loadOrders">
      {{ errorMessage }}，点击重试
    </view>
    <view v-else-if="!getToken()" class="state-panel">
      <text class="state-title">请先登录</text>
      <text class="state-text">登录后可查看订单记录。</text>
      <button class="primary-button" @tap="openArtworks">去看作品</button>
    </view>
    <view v-else-if="!orders.length" class="state-panel">
      <text class="state-title">暂无订单</text>
      <text class="state-text">喜欢的作品可以先加入购物车，再统一结算。</text>
      <button class="primary-button" @tap="openArtworks">去选作品</button>
    </view>

    <view v-else class="order-list">
      <view v-for="order in orders" :key="order.id" class="order-card" @tap="openDetail(order)">
        <view class="order-header">
          <text class="order-no">订单 {{ order.order_no }}</text>
          <text class="status-text">{{ order.status_text }}</text>
        </view>
        <view class="order-items">
          <image
            v-for="item in order.items.slice(0, 3)"
            :key="item.id"
            class="cover"
            mode="aspectFill"
            :src="resolveAssetUrl(item.cover_url)"
          />
          <view v-if="order.items.length > 3" class="more-cover">+{{ order.items.length - 3 }}</view>
        </view>
        <view class="order-footer">
          <text class="time-text">{{ formatDateTime(order.created_at) }}</text>
          <text class="amount-text">共 {{ order.total_quantity }} 件 · {{ formatPrice(order.total_amount) }}</text>
        </view>
        <view v-if="order.status === 'pending_payment'" class="order-actions">
          <button class="pay-button" :disabled="payingOrderId !== null" @tap.stop="handlePay(order)">
            {{ payingOrderId === order.id ? '处理中...' : '去支付' }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 12rpx;
  overflow-x: auto;
  padding-bottom: 8rpx;
}

.tab-button {
  flex: 0 0 auto;
  margin: 0;
  min-width: 132rpx;
  height: 64rpx;
  color: #6b5f55;
  font-size: 24rpx;
  line-height: 64rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.tab-button.active {
  color: #fff;
  font-weight: 700;
  background: #18212f;
  border-color: #18212f;
}

.state-panel,
.order-card {
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.state-panel {
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  color: #667085;
  text-align: center;
}

.error-state {
  color: #b42318;
}

.state-title,
.state-text,
.order-no,
.status-text,
.time-text,
.amount-text {
  display: block;
}

.state-title {
  color: #18212f;
  font-size: 34rpx;
  font-weight: 700;
}

.state-text {
  margin-top: 12rpx;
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

.order-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  margin-top: 24rpx;
}

.order-card {
  padding: 24rpx;
}

.order-header,
.order-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.order-no {
  overflow: hidden;
  color: #18212f;
  font-size: 26rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-text {
  flex: 0 0 auto;
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 700;
}

.order-items {
  display: flex;
  gap: 14rpx;
  margin-top: 22rpx;
}

.cover,
.more-cover {
  width: 112rpx;
  height: 112rpx;
  background: #e4d7c5;
  border-radius: 8rpx;
}

.more-cover {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 26rpx;
  font-weight: 700;
}

.order-footer {
  margin-top: 22rpx;
}

.order-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 20rpx;
}

.time-text {
  color: #667085;
  font-size: 23rpx;
}

.amount-text {
  color: #18212f;
  font-size: 25rpx;
  font-weight: 700;
}

.pay-button {
  margin: 0;
  width: 160rpx;
  height: 60rpx;
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 60rpx;
  background: #18212f;
  border-radius: 8rpx;
}
</style>
