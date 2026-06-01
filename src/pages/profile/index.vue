<script setup lang="ts">
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { onUnmounted, ref } from 'vue'

import { clearToken, getToken } from '../../services/request'
import {
  getMe,
  loginWithPhone,
  loginWithWechat,
  sendPhoneCode,
  updateMe,
  type UserProfile,
} from '../../services/user'

const texts = {
  avatar: '头像',
  guest: '未登录',
  loggedIn: '已登录',
  loginHint: '点击头像登录',
  loading: '正在处理...',
  formTitle: '基本信息',
  nicknamePlaceholder: '请输入昵称',
  avatarPlaceholder: '请输入头像 URL',
  wechatLogin: '微信快捷登录',
  phoneLogin: '手机验证码登录',
  phonePlaceholder: '请输入手机号',
  codePlaceholder: '请输入验证码',
  getCode: '获取验证码',
  loginButton: '登录',
  saveButton: '保存资料',
  favorites: '我的收藏',
  orders: '我的订单',
  view: '查看',
  logout: '退出登录',
  logoutAction: '退出',
}

type LoginMode = 'wechat' | 'phone'

const profile = ref<UserProfile | null>(null)
const nickname = ref('')
const avatarUrl = ref('')
const phone = ref('')
const phoneCode = ref('')
const loginMode = ref<LoginMode>('wechat')
const isLoginPanelVisible = ref(false)
const loading = ref(false)
const saving = ref(false)
const sendingCode = ref(false)
const countdown = ref(0)
const errorMessage = ref('')
let countdownTimer: ReturnType<typeof setInterval> | null = null

function syncForm(user: UserProfile | null) {
  nickname.value = user?.nickname || ''
  avatarUrl.value = user?.avatar_url || ''
  phone.value = user?.phone || ''
}

function validatePhone(value: string) {
  return /^1[3-9]\d{9}$/.test(value)
}

function startCountdown(seconds: number) {
  countdown.value = seconds
  if (countdownTimer) {
    clearInterval(countdownTimer)
  }
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0 && countdownTimer) {
      clearInterval(countdownTimer)
      countdownTimer = null
    }
  }, 1000)
}

function openLoginPanel() {
  if (profile.value) {
    return
  }
  errorMessage.value = ''
  isLoginPanelVisible.value = true
}

function closeLoginPanel() {
  if (loading.value) {
    return
  }
  isLoginPanelVisible.value = false
}

async function loadProfile() {
  if (!getToken()) {
    profile.value = null
    syncForm(null)
    uni.stopPullDownRefresh()
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    profile.value = await getMe()
    syncForm(profile.value)
  } catch (error) {
    clearToken()
    profile.value = null
    syncForm(null)
    errorMessage.value = error instanceof Error ? error.message : '用户信息加载失败'
  } finally {
    loading.value = false
    uni.stopPullDownRefresh()
  }
}

async function handleWechatLogin() {
  if (loading.value) {
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const loginResult = await new Promise<UniApp.LoginRes>((resolve, reject) => {
      uni.login({ provider: 'weixin', success: resolve, fail: reject })
    })
    const result = await loginWithWechat({
      code: loginResult.code || `dev-${Date.now()}`,
      nickname: nickname.value.trim() || '艺术访客',
      avatar_url: avatarUrl.value.trim() || undefined,
    })
    profile.value = result.user
    syncForm(result.user)
    isLoginPanelVisible.value = false
    uni.showToast({ title: '登录成功', icon: 'success' })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function handleSendPhoneCode() {
  const normalizedPhone = phone.value.trim()
  if (!validatePhone(normalizedPhone)) {
    uni.showToast({ title: '请输入正确手机号', icon: 'none' })
    return
  }
  if (sendingCode.value || countdown.value > 0) {
    return
  }
  sendingCode.value = true
  errorMessage.value = ''
  try {
    const result = await sendPhoneCode(normalizedPhone)
    startCountdown(result.cooldown_seconds)
    // 本地联调阶段后端会返回 debug_code，方便开发者直接完成验证码登录闭环。
    if (result.debug_code) {
      phoneCode.value = result.debug_code
      uni.showToast({ title: `验证码：${result.debug_code}`, icon: 'none' })
    } else {
      uni.showToast({ title: '验证码已发送', icon: 'success' })
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '验证码发送失败'
  } finally {
    sendingCode.value = false
  }
}

async function handlePhoneLogin() {
  const normalizedPhone = phone.value.trim()
  const normalizedCode = phoneCode.value.trim()
  if (!validatePhone(normalizedPhone)) {
    uni.showToast({ title: '请输入正确手机号', icon: 'none' })
    return
  }
  if (!/^\d{6}$/.test(normalizedCode)) {
    uni.showToast({ title: '请输入 6 位验证码', icon: 'none' })
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await loginWithPhone({
      phone: normalizedPhone,
      code: normalizedCode,
      nickname: nickname.value.trim() || undefined,
    })
    profile.value = result.user
    syncForm(result.user)
    phoneCode.value = ''
    isLoginPanelVisible.value = false
    uni.showToast({ title: '登录成功', icon: 'success' })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function handleSave() {
  if (!profile.value || saving.value) {
    return
  }
  const normalizedNickname = nickname.value.trim()
  if (!normalizedNickname) {
    uni.showToast({ title: '昵称不能为空', icon: 'none' })
    return
  }
  saving.value = true
  try {
    profile.value = await updateMe({
      nickname: normalizedNickname,
      avatar_url: avatarUrl.value.trim() || null,
    })
    syncForm(profile.value)
    uni.showToast({ title: '保存成功', icon: 'success' })
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '保存失败',
      icon: 'none',
    })
  } finally {
    saving.value = false
  }
}

function handleLogout() {
  clearToken()
  profile.value = null
  phoneCode.value = ''
  syncForm(null)
  uni.showToast({ title: '已退出登录', icon: 'none' })
}

function openFavorites() {
  uni.navigateTo({ url: '/pages/favorites/index' })
}

function openOrders() {
  uni.navigateTo({ url: '/pages/orders/index' })
}

onShow(() => {
  void loadProfile()
})

onPullDownRefresh(() => {
  void loadProfile()
})

onUnmounted(() => {
  if (countdownTimer) {
    clearInterval(countdownTimer)
  }
})
</script>

<template>
  <view class="page profile-page">
    <view class="profile-card" :class="{ clickable: !profile }" @tap="openLoginPanel">
      <image v-if="avatarUrl" class="avatar" mode="aspectFill" :src="avatarUrl" />
      <view v-else class="avatar empty-avatar">{{ texts.avatar }}</view>
      <view class="profile-main">
        <text class="nickname">{{ profile?.nickname || texts.guest }}</text>
        <text class="status">{{ profile ? texts.loggedIn : texts.loginHint }}</text>
      </view>
    </view>

    <view v-if="errorMessage && !isLoginPanelVisible" class="state-box error-state">
      {{ errorMessage }}
    </view>
    <view v-if="loading && !isLoginPanelVisible" class="state-box">{{ texts.loading }}</view>

    <view v-if="profile" class="form-panel">
      <text class="form-title">{{ texts.formTitle }}</text>
      <input v-model="nickname" class="form-input" :placeholder="texts.nicknamePlaceholder" />
      <input v-model="avatarUrl" class="form-input" :placeholder="texts.avatarPlaceholder" />
      <button class="primary-button" :disabled="saving" @tap="handleSave">
        {{ texts.saveButton }}
      </button>
    </view>

    <view v-if="profile" class="menu-list">
      <view class="menu-item" @tap="openOrders">
        <text>{{ texts.orders }}</text>
        <text class="menu-arrow">{{ texts.view }}</text>
      </view>
      <view class="menu-item" @tap="openFavorites">
        <text>{{ texts.favorites }}</text>
        <text class="menu-arrow">{{ texts.view }}</text>
      </view>
      <view class="menu-item danger" @tap="handleLogout">
        <text>{{ texts.logout }}</text>
        <text class="menu-arrow">{{ texts.logoutAction }}</text>
      </view>
    </view>

    <view v-if="isLoginPanelVisible" class="login-mask" @tap="closeLoginPanel">
      <view class="login-sheet" @tap.stop>
        <view class="sheet-header">
          <text class="sheet-title">登录</text>
          <text class="sheet-close" @tap="closeLoginPanel">关闭</text>
        </view>

        <view v-if="errorMessage" class="state-box error-state sheet-state">
          {{ errorMessage }}
        </view>

        <view class="login-tabs">
          <button
            class="tab-button"
            :class="{ active: loginMode === 'wechat' }"
            @tap="loginMode = 'wechat'"
          >
            {{ texts.wechatLogin }}
          </button>
          <button
            class="tab-button"
            :class="{ active: loginMode === 'phone' }"
            @tap="loginMode = 'phone'"
          >
            {{ texts.phoneLogin }}
          </button>
        </view>

        <button
          v-if="loginMode === 'wechat'"
          class="primary-button"
          :disabled="loading"
          @tap="handleWechatLogin"
        >
          {{ loading ? texts.loading : texts.wechatLogin }}
        </button>

        <view v-else class="phone-login">
          <input
            v-model="phone"
            class="form-input"
            type="number"
            maxlength="11"
            :placeholder="texts.phonePlaceholder"
          />
          <view class="code-row">
            <input
              v-model="phoneCode"
              class="form-input code-input"
              type="number"
              maxlength="6"
              :placeholder="texts.codePlaceholder"
            />
            <button
              class="code-button"
              :disabled="sendingCode || countdown > 0"
              @tap="handleSendPhoneCode"
            >
              {{ countdown > 0 ? `${countdown}s` : texts.getCode }}
            </button>
          </view>
          <button class="primary-button" :disabled="loading" @tap="handlePhoneLogin">
            {{ loading ? texts.loading : texts.loginButton }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.profile-card,
.form-panel,
.menu-list,
.state-box,
.login-sheet {
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 14rpx 32rpx rgba(31, 41, 51, 0.06);
}

.profile-card {
  position: relative;
  overflow: hidden;
  display: flex;
  gap: 24rpx;
  align-items: center;
  padding: 34rpx 28rpx;
  color: #fff;
  background:
    linear-gradient(135deg, rgba(24, 33, 47, 0.94), rgba(125, 86, 54, 0.88)),
    #18212f;
}

.profile-card.clickable {
  cursor: pointer;
}

.profile-card::after {
  position: absolute;
  top: -84rpx;
  right: -72rpx;
  width: 220rpx;
  height: 220rpx;
  background: rgba(201, 145, 75, 0.22);
  border: 1rpx solid rgba(255, 255, 255, 0.18);
  border-radius: 50%;
  content: "";
}

.avatar {
  position: relative;
  z-index: 1;
  width: 128rpx;
  height: 128rpx;
  background: #e4d7c5;
  border: 4rpx solid rgba(255, 255, 255, 0.42);
  border-radius: 64rpx;
}

.empty-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a8175;
  font-size: 24rpx;
}

.profile-main {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.nickname,
.status,
.form-title,
.sheet-title,
.sheet-close {
  display: block;
}

.nickname {
  font-size: 36rpx;
  font-weight: 700;
}

.status {
  margin-top: 10rpx;
  color: rgba(255, 255, 255, 0.76);
  font-size: 24rpx;
}

.state-box {
  margin-top: 20rpx;
  padding: 28rpx;
  color: #667085;
  text-align: center;
}

.error-state {
  color: #b42318;
}

.form-panel {
  margin-top: 24rpx;
  padding: 28rpx;
}

.form-title {
  margin-bottom: 20rpx;
  color: #18212f;
  font-size: 30rpx;
  font-weight: 700;
}

.form-input {
  box-sizing: border-box;
  width: 100%;
  height: 76rpx;
  margin-top: 16rpx;
  padding: 0 24rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.login-mask {
  position: fixed;
  z-index: 99;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: flex-end;
  padding: 28rpx;
  background: rgba(24, 33, 47, 0.42);
}

.login-sheet {
  box-sizing: border-box;
  width: 100%;
  padding: 28rpx;
}

.sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sheet-title {
  color: #18212f;
  font-size: 32rpx;
  font-weight: 700;
}

.sheet-close {
  color: #9a632e;
  font-size: 26rpx;
  font-weight: 600;
}

.sheet-state {
  margin-top: 18rpx;
  padding: 20rpx;
}

.login-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12rpx;
  margin-top: 24rpx;
}

.tab-button,
.code-button {
  height: 72rpx;
  color: #6b5f55;
  font-size: 26rpx;
  line-height: 72rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.tab-button.active {
  color: #fff;
  background: #9a632e;
}

.phone-login {
  margin-top: 8rpx;
}

.code-row {
  display: grid;
  grid-template-columns: 1fr 196rpx;
  gap: 12rpx;
  align-items: end;
}

.code-input {
  min-width: 0;
}

.code-button {
  margin-top: 16rpx;
}

.primary-button {
  margin-top: 24rpx;
  color: #fff;
  font-weight: 700;
  background: #18212f;
  border-radius: 8rpx;
}

.menu-list {
  margin-top: 24rpx;
}

.menu-item {
  display: flex;
  justify-content: space-between;
  padding: 28rpx;
  color: #18212f;
  font-size: 28rpx;
  border-bottom: 1rpx solid #efe5d8;
}

.menu-item:last-child {
  border-bottom: 0;
}

.menu-arrow {
  color: #9a632e;
  font-weight: 600;
}

.danger {
  color: #b42318;
}
</style>
