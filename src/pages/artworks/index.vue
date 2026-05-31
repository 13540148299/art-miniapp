<script setup lang="ts">
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { computed, getCurrentInstance, nextTick, ref } from 'vue'

import { getArtworks, type Artwork } from '../../services/artworks'
import { addToCart, formatPrice, getArtworkPrice, getStockText } from '../../services/cart'
import { getCategories, type CategoryNode } from '../../services/categories'
import { getToken, resolveAssetUrl } from '../../services/request'

const PAGE_SIZE = 100
const ALL_CATEGORY_KEY = 'all'
const UNCATEGORIZED_KEY = 'uncategorized'

type CategoryMenuItem = {
  key: string
  name: string
  level: number
  sectionId: string
  menuId: string
  count: number
}

type ArtworkGroup = {
  key: string
  name: string
  sectionId: string
  items: Artwork[]
}

type SectionPosition = {
  key: string
  top: number
}

type ScrollEvent = {
  detail: {
    scrollTop: number
  }
}

const artworks = ref<Artwork[]>([])
const categories = ref<CategoryNode[]>([])
const keyword = ref('')
const activeCategoryKey = ref(ALL_CATEGORY_KEY)
const page = ref(1)
const total = ref(0)
const loading = ref(false)
const refreshing = ref(false)
const errorMessage = ref('')
const rightScrollTarget = ref('')
const menuScrollTarget = ref('')
const sectionPositions = ref<SectionPosition[]>([])
const instance = getCurrentInstance()
let syncingByMenu = false
let currentContentScrollTop = 0

const hasMore = computed(() => artworks.value.length < total.value)
const categoryNameMap = computed(() => {
  const map = new Map<string, string>()

  function collect(nodes: CategoryNode[]) {
    nodes.forEach((node) => {
      map.set(String(node.id), node.name)
      collect(node.children || [])
    })
  }

  collect(categories.value)
  return map
})
const categoryMenu = computed<CategoryMenuItem[]>(() => {
  const countMap = new Map<string, number>()
  const nameMap = new Map<string, string>()

  artworks.value.forEach((item) => {
    const key = getArtworkCategoryKey(item)
    countMap.set(key, (countMap.get(key) || 0) + 1)
    if (!nameMap.has(key)) {
      nameMap.set(key, item.category_name || '未分类')
    }
  })

  const result: CategoryMenuItem[] = [
    {
      key: ALL_CATEGORY_KEY,
      name: '全部',
      level: 0,
      sectionId: buildDomId('section', ALL_CATEGORY_KEY),
      menuId: buildDomId('menu', ALL_CATEGORY_KEY),
      count: artworks.value.length,
    },
  ]

  function collect(nodes: CategoryNode[], level: number) {
    nodes.forEach((node) => {
      const key = String(node.id)
      result.push({
        key,
        name: node.name,
        level,
        sectionId: buildDomId('section', key),
        menuId: buildDomId('menu', key),
        count: countMap.get(key) || 0,
      })
      collect(node.children || [], level + 1)
    })
  }

  collect(categories.value, 0)

  const knownKeys = new Set(result.map((item) => item.key))
  countMap.forEach((count, key) => {
    if (knownKeys.has(key) || key === UNCATEGORIZED_KEY) {
      return
    }
    result.push({
      key,
      name: nameMap.get(key) || '未分类',
      level: 0,
      sectionId: buildDomId('section', key),
      menuId: buildDomId('menu', key),
      count,
    })
  })

  if (countMap.has(UNCATEGORIZED_KEY)) {
    result.push({
      key: UNCATEGORIZED_KEY,
      name: '未分类',
      level: 0,
      sectionId: buildDomId('section', UNCATEGORIZED_KEY),
      menuId: buildDomId('menu', UNCATEGORIZED_KEY),
      count: countMap.get(UNCATEGORIZED_KEY) || 0,
    })
  }

  return result
})
const artworkGroups = computed<ArtworkGroup[]>(() => {
  const groups = new Map<string, ArtworkGroup>()
  categoryMenu.value
    .filter((item) => item.key !== ALL_CATEGORY_KEY)
    .forEach((item) => {
      groups.set(item.key, {
        key: item.key,
        name: item.name,
        sectionId: item.sectionId,
        items: [],
      })
    })

  artworks.value.forEach((item) => {
    const key = getArtworkCategoryKey(item)
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        name: item.category_name || '未分类',
        sectionId: buildDomId('section', key),
        items: [],
      })
    }
    groups.get(key)?.items.push(item)
  })

  return [...groups.values()]
})

function openDetail(id: number) {
  uni.navigateTo({ url: `/pages/artwork-detail/index?id=${id}` })
}

function normalizeKeyword(value: string) {
  return value.trim()
}

function getArtworkCategoryKey(item: Artwork) {
  if (item.category_id) {
    return String(item.category_id)
  }

  if (item.category_name) {
    for (const [id, name] of categoryNameMap.value.entries()) {
      if (name === item.category_name) {
        return id
      }
    }
  }

  return UNCATEGORIZED_KEY
}

function buildDomId(prefix: string, key: string) {
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0
  }
  return `${prefix}-${hash.toString(36)}`
}

function getCategoryIconSource(item: CategoryMenuItem) {
  const iconMap: Record<string, string> = {
    全部: '/static/icons/all.png',
    美术: '/static/icons/paint.png',
    摄影: '/static/icons/photo.png',
    手工: '/static/icons/hand-operate.png',
    国画: '/static/icons/guohua.png',
    拼豆: '/static/icons/pindou.png',
  }

  return iconMap[item.name] || '/static/icons/all.png'
}

function updateActiveCategory(key: string) {
  activeCategoryKey.value = key
  menuScrollTarget.value = buildDomId('menu', key)
}

function measureSections() {
  void nextTick(() => {
    const query = uni.createSelectorQuery().in(instance?.proxy)
    query.select('.content-scroll').boundingClientRect()
    query.selectAll('.category-section').boundingClientRect()
    query.exec((result) => {
      const scrollRect = result?.[0] as UniApp.NodeInfo | null
      const sectionRects = (result?.[1] || []) as UniApp.NodeInfo[]
      if (!scrollRect || !sectionRects.length) {
        sectionPositions.value = []
        return
      }

      sectionPositions.value = sectionRects
        .map((rect) => ({
          key: String(rect.dataset?.key || ''),
          top: (rect.top || 0) - (scrollRect.top || 0) + currentContentScrollTop,
        }))
        .filter((item) => item.key)
        .sort((first, second) => first.top - second.top)
    })
  })
}

async function loadCategories() {
  try {
    const result = await getCategories()
    categories.value = result.items
    measureSections()
  } catch (error) {
    // 分类加载失败不阻断作品列表，保留搜索和分页能力可用。
    console.warn('分类加载失败', error)
  }
}

async function loadArtworks(reset = false) {
  if (loading.value) {
    return
  }
  if (!reset && !hasMore.value && artworks.value.length > 0) {
    return
  }

  loading.value = true
  errorMessage.value = ''
  const nextPage = reset ? 1 : page.value

  try {
    const result = await getArtworks({
      page: nextPage,
      page_size: PAGE_SIZE,
      keyword: normalizeKeyword(keyword.value) || undefined,
    })
    artworks.value = reset ? result.items : [...artworks.value, ...result.items]
    page.value = result.page + 1
    total.value = result.total
    if (reset) {
      updateActiveCategory(ALL_CATEGORY_KEY)
      rightScrollTarget.value = buildDomId('section', ALL_CATEGORY_KEY)
    }
    measureSections()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '作品列表加载失败'
  } finally {
    loading.value = false
    if (refreshing.value) {
      refreshing.value = false
      uni.stopPullDownRefresh()
    }
  }
}

function handleSearch() {
  void loadArtworks(true)
}

function clearSearch() {
  keyword.value = ''
  void loadArtworks(true)
}

function selectCategory(item: CategoryMenuItem) {
  if (activeCategoryKey.value === item.key) {
    return
  }
  syncingByMenu = true
  updateActiveCategory(item.key)
  rightScrollTarget.value = item.sectionId

  setTimeout(() => {
    syncingByMenu = false
  }, 350)
}

function handleContentScroll(event: ScrollEvent) {
  currentContentScrollTop = event.detail.scrollTop
  if (syncingByMenu || !sectionPositions.value.length) {
    return
  }

  const scrollTop = event.detail.scrollTop
  const activeSection = sectionPositions.value.reduce((current, item) => {
    return scrollTop + 24 >= item.top ? item : current
  }, sectionPositions.value[0])

  if (activeSection?.key && activeSection.key !== activeCategoryKey.value) {
    updateActiveCategory(activeSection.key)
  }
}

function handleScrollToLower() {
  void loadArtworks(false)
}

async function handleAddCart(item: Artwork) {
  if (!getToken()) {
    uni.showToast({ title: '请先登录', icon: 'none' })
    uni.switchTab({ url: '/pages/profile/index' })
    return
  }
  try {
    await addToCart(item)
    uni.showToast({ title: '已加入购物车', icon: 'success' })
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '加入购物车失败',
      icon: 'none',
    })
  }
}

onLoad(() => {
  void loadCategories()
  void loadArtworks(true)
})

onPullDownRefresh(() => {
  refreshing.value = true
  void loadArtworks(true)
})
</script>

<template>
  <view class="page">
    <view class="search-row">
      <input
        v-model="keyword"
        class="search-input"
        confirm-type="search"
        placeholder="搜索作品或艺术家"
        @confirm="handleSearch"
      />
      <button v-if="keyword" class="icon-button" @tap="clearSearch">清空</button>
      <button class="search-button" @tap="handleSearch">搜索</button>
    </view>

    <view v-if="errorMessage" class="state-box error-state" @tap="loadArtworks(true)">
      {{ errorMessage }}，点击重试
    </view>

    <view v-else class="catalog-layout">
      <scroll-view class="menu-scroll" scroll-y :scroll-into-view="menuScrollTarget">
        <view
          v-for="item in categoryMenu"
          :id="item.menuId"
          :key="item.key"
          class="menu-item"
          :class="{ active: activeCategoryKey === item.key }"
          :style="{ paddingLeft: `${18 + item.level * 22}rpx` }"
          @tap="selectCategory(item)"
        >
          <view class="menu-line">
            <view class="menu-icon">
              <image class="menu-icon-image" mode="aspectFit" :src="getCategoryIconSource(item)" />
            </view>
            <text class="menu-name">{{ item.name }}</text>
          </view>
          <text class="menu-count">{{ item.count }} 件</text>
        </view>
      </scroll-view>

      <scroll-view
        class="content-scroll"
        scroll-y
        :scroll-into-view="rightScrollTarget"
        scroll-with-animation
        @scroll="handleContentScroll"
        @scrolltolower="handleScrollToLower"
      >
        <view
          :id="buildDomId('section', ALL_CATEGORY_KEY)"
          class="summary-section category-section"
          :data-key="ALL_CATEGORY_KEY"
        >
          <text class="summary-title">全部作品</text>
          <text class="summary-subtitle">共 {{ total }} 件作品</text>
          <text v-if="!loading && !artworks.length" class="summary-empty">暂无符合条件的作品</text>
        </view>

        <view
          v-for="group in artworkGroups"
          :id="group.sectionId"
          :key="group.key"
          class="category-section"
          :data-key="group.key"
        >
          <view class="section-title-row">
            <text class="section-title">{{ group.name }}</text>
            <text class="section-count">{{ group.items.length }} 件</text>
          </view>

          <view
            v-for="item in group.items"
            :key="item.id"
            class="artwork-card"
            @tap="openDetail(item.id)"
          >
            <image
              v-if="item.cover_url || item.display_url"
              class="cover"
              mode="aspectFill"
              :src="resolveAssetUrl(item.cover_url || item.display_url)"
            />
            <view v-else class="cover empty-cover">暂无图片</view>
            <view class="card-content">
              <text class="title">{{ item.title }}</text>
              <text class="meta">{{ item.artist_name }}</text>
              <text class="submeta">
                {{ item.category_name || '未分类' }}
                <template v-if="item.creation_year"> · {{ item.creation_year }}</template>
              </text>
              <text class="price-text">{{ formatPrice(getArtworkPrice(item)) }}</text>
              <view class="card-footer">
                <text class="stock-text">{{ getStockText(item) }}</text>
                <button class="cart-button" @tap.stop="handleAddCart(item)">加入购物车</button>
              </view>
            </view>
          </view>

          <view v-if="!group.items.length" class="group-empty">该分类暂无作品</view>
        </view>

        <view v-if="loading" class="load-more">正在加载...</view>
        <view v-else-if="artworks.length && !hasMore" class="load-more">已加载全部作品</view>
      </scroll-view>
    </view>
  </view>
</template>

<style scoped>
.search-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 24rpx;
  padding: 12rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 12rpx 30rpx rgba(31, 41, 51, 0.06);
}

.search-input {
  flex: 1;
  height: 76rpx;
  min-width: 0;
  padding: 0 24rpx;
  background: #f7f4ee;
  border: 1rpx solid #efe5d8;
  border-radius: 10rpx;
  font-size: 28rpx;
}

.icon-button,
.search-button {
  flex: 0 0 auto;
  height: 76rpx;
  padding: 0 24rpx;
  color: #1f2933;
  font-size: 26rpx;
  line-height: 76rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
}

.search-button {
  color: #fff;
  font-weight: 700;
  background: #18212f;
  border-color: #18212f;
}

.catalog-layout {
  display: flex;
  height: calc(100vh - 180rpx);
  min-height: 720rpx;
  overflow: hidden;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 14rpx;
  box-shadow: 0 18rpx 44rpx rgba(31, 41, 51, 0.08);
}

.menu-scroll {
  flex: 0 0 226rpx;
  width: 226rpx;
  height: 100%;
  background: #f1eadf;
  border-right: 1rpx solid #eadfce;
}

.menu-item {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 112rpx;
  padding: 18rpx 14rpx 18rpx 18rpx;
  color: #667085;
  font-size: 28rpx;
  border-bottom: 1rpx solid #e4d7c5;
}

.menu-item.active {
  color: #18212f;
  background: #fff;
  font-weight: 700;
}

.menu-item.active::before {
  position: absolute;
  top: 24rpx;
  bottom: 24rpx;
  left: 0;
  width: 6rpx;
  background: #bd7a36;
  border-radius: 0 6rpx 6rpx 0;
  content: "";
}

.menu-line {
  display: flex;
  align-items: center;
  gap: 10rpx;
  min-width: 0;
}

.menu-icon {
  flex: 0 0 60rpx;
  width: 60rpx;
  height: 60rpx;
}

.menu-item.active .menu-icon {
  filter: drop-shadow(0 8rpx 16rpx rgba(154, 99, 46, 0.22));
}

.menu-icon-image {
  display: block;
  width: 100%;
  height: 100%;
}

.menu-name,
.menu-count,
.summary-title,
.summary-subtitle,
.summary-empty,
.section-title,
.section-count {
  display: block;
}

.menu-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-count {
  margin-top: 6rpx;
  padding-left: 52rpx;
  color: #8a8175;
  font-size: 22rpx;
  font-weight: 400;
}

.content-scroll {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: #fffaf4;
}

.state-box {
  padding: 48rpx 24rpx;
  color: #667085;
  text-align: center;
  background: #fff;
  border-radius: 12rpx;
  box-shadow: 0 12rpx 28rpx rgba(31, 41, 51, 0.06);
}

.error-state {
  color: #b42318;
}

.summary-section,
.category-section {
  padding: 24rpx 20rpx 0;
}

.summary-section {
  padding-bottom: 10rpx;
}

.summary-title {
  color: #18212f;
  font-size: 38rpx;
  font-weight: 700;
}

.summary-subtitle {
  margin-top: 8rpx;
  color: #667085;
  font-size: 26rpx;
}

.summary-empty {
  margin-top: 28rpx;
  padding: 40rpx 20rpx;
  color: #8a8175;
  font-size: 24rpx;
  text-align: center;
  background: #faf8f5;
  border: 1rpx dashed #e7ded3;
  border-radius: 8rpx;
}

.section-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.section-title {
  min-width: 0;
  overflow: hidden;
  color: #18212f;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-count {
  flex: 0 0 auto;
  margin-left: 16rpx;
  color: #8a8175;
  font-size: 24rpx;
}

.group-empty {
  margin-bottom: 16rpx;
  padding: 32rpx 20rpx;
  color: #8a8175;
  font-size: 24rpx;
  text-align: center;
  background: #fff;
  border: 1rpx dashed #e4d7c5;
  border-radius: 8rpx;
}

.artwork-card {
  display: flex;
  gap: 18rpx;
  min-width: 0;
  margin-bottom: 16rpx;
  padding: 16rpx;
  background: #fff;
  border: 1rpx solid #efe5d8;
  border-radius: 8rpx;
  box-shadow: 0 10rpx 24rpx rgba(31, 41, 51, 0.05);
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
  font-size: 24rpx;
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
  font-size: 32rpx;
  font-weight: 600;
}

.card-content {
  flex: 1;
  min-width: 0;
  padding-top: 4rpx;
}

.meta {
  margin-top: 8rpx;
  color: #667085;
  font-size: 26rpx;
}

.submeta {
  margin-top: 6rpx;
  color: #8a8175;
  font-size: 24rpx;
}

.price-text {
  margin-top: 10rpx;
  color: #bd7a36;
  font-size: 28rpx;
  font-weight: 700;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12rpx;
}

.stock-text {
  color: #9a632e;
  font-size: 24rpx;
  font-weight: 600;
}

.cart-button {
  margin: 0;
  width: 152rpx;
  height: 56rpx;
  color: #fff;
  font-size: 22rpx;
  line-height: 56rpx;
  background: #18212f;
  border-radius: 8rpx;
}

.load-more {
  padding: 28rpx 0;
  color: #8a8175;
  font-size: 24rpx;
  text-align: center;
}
</style>
